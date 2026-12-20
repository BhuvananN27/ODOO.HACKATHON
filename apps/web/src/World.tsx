import { Canvas, useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as T from 'three'
import { DawnMotes, HorizonHills, ReflectionStage, Sky } from './Daybreak'
import Composer from './Composer'
import { Kit, Parts, Sign, Soft, Tarmac, workshop, ink, yellow, cream } from './Set'
import { useTour } from './scene'
import { getQualityConfig, useQuality } from './quality'
import { createBeamGradientTexture } from './Textures'
import Campus from './Campus'
import Vehicle from './Vehicle'

const alternate = import.meta.env.DEV && new URLSearchParams(location.search).has('agx')

type Props = { onReady: () => void; onFail: () => void }
const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
const path = (a: number[][]) =>
  new T.CatmullRomCurve3(
    a.map(([x, y, z]) => vec(x, y, z)),
    false,
    'catmullrom',
    0.38,
  )

// Independent driving path and cinematic camera spline preserving established composition
const track = path([
  [0, 0, 0],
  [0, 0, 4],
  [0, 0, 10],
  [1, 0, 14],
  [5, 0, 16],
  [12, 0, 16],
  [18, 0, 16],
  [22, 0, 14],
  [23, 0, 10],
  [23, 0, 1],
  [21, 0, -4],
  [17, 0, -5],
  [14, 0, -5],
])
const cameraRail = path([
  [6.06, 3.52, 7.25],
  [4.55, 2.18, 7.25],
  [5.4, 2.65, 9.0],
  [7.8, 3.0, 9.2],
  [10.2, 4.75, 13.0],
  [8.0, 5.2, 22.0],
  [3.0, 6.3, 25.0],
  [12.0, 7.3, 26.0],
  [15.8, 8.8, 18.0],
  [12.0, 6.8, 6.2],
  [8.5, 5.1, 3.4],
  [16.0, 10.6, 12.2],
  [24.0, 25.5, 28.5],
  [25.0, 35.5, 35.5],
  [18.2, 35.0, 35.2],
  [11.4, 26.5, 30.2],
])

const clamp = T.MathUtils.clamp,
  smooth = T.MathUtils.smoothstep

// Fixed shutter slat height & count so slats neatly disappear into the drum housing as the door opens
const SLAT_COUNT = 21
const SLAT_STEP = 0.144
const LINTEL_CLIP = 3.22

function Shutter({ progressRef }: { progressRef: React.RefObject<number> }) {
  const slatRef = useRef<T.InstancedMesh>(null!)
  const dummy = useMemo(() => new T.Object3D(), [])
  const cYellow = useMemo(() => new T.Color(yellow), [])
  const cEven = useMemo(() => new T.Color('#475260'), [])
  const cOdd = useMemo(() => new T.Color('#3b4552'), [])
  useEffect(() => {
    for (let i = 0; i < SLAT_COUNT; i++) {
      slatRef.current.setColorAt(i, i === 0 ? cYellow : i % 2 ? cOdd : cEven)
    }
    slatRef.current.instanceColor!.needsUpdate = true
  }, [cYellow, cEven, cOdd])

  useFrame(() => {
    const p = progressRef.current
    // Ease door open cleanly from p=0.015 to p=0.14 with smooth mechanical deceleration
    const lift = 2.08 + 1.24 * smooth(p, 0.0, 0.135)
    for (let i = 0; i < SLAT_COUNT; i++) {
      const y = lift + i * SLAT_STEP
      if (y > LINTEL_CLIP) {
        dummy.position.set(0, LINTEL_CLIP, -2.09)
        dummy.scale.set(0, 0, 0)
      } else {
        dummy.position.set(0, y, -2.09)
        dummy.scale.set(4.68, 0.136, 0.11)
      }
      dummy.updateMatrix()
      slatRef.current.setMatrixAt(i, dummy.matrix)
    }
    slatRef.current.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={slatRef} args={[undefined, undefined, SLAT_COUNT]} castShadow receiveShadow>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial roughness={0.5} metalness={0.35} />
    </instancedMesh>
  )
}

function Stage({ onReady }: { onReady: () => void }) {
  const tier = useQuality((s) => s.tier)
  const config = useMemo(() => getQualityConfig(tier), [tier])
  const kit = useMemo(() => {
    const k = new Kit()
    workshop(k)
    return k
  }, [])
  const beamTex = useMemo(() => createBeamGradientTexture(), [])
  useEffect(() => () => beamTex.dispose(), [beamTex])

  const car = useRef<T.Group>(null!)
  const sun = useRef<T.DirectionalLight>(null!)
  const rim = useRef<T.DirectionalLight>(null!)
  const fill = useRef<T.HemisphereLight>(null!)
  const headSpot = useRef<T.SpotLight>(null!)
  const headTarget = useMemo(() => new T.Object3D(), [])
  const beams = useRef<T.Group>(null!)

  const t = useRef(useTour.getState().progress)
  const travel = useRef(0),
    steer = useRef(0),
    lean = useRef(0),
    braking = useRef(0),
    signal = useRef(0),
    beamBoost = useRef(1),
    clock = useRef(0),
    flashTimer = useRef(0),
    prevU = useRef(0)

  const gear = useTour((s) => s.gear)
  const stage = useTour((s) => s.stage)
  const bike = gear === 0 && stage > 0
  const stats = useRef({ time: 0, frames: 0, slow: 0 })
  const cool = useMemo(() => new T.Color('#9ec4f8'), [])
  const firstWarm = useMemo(() => new T.Color('#ffc47e'), [])
  const dayWarm = useMemo(() => new T.Color('#ffe0a8'), [])
  const blueFog = useMemo(() => new T.Color('#344869'), [])
  const firstFog = useMemo(() => new T.Color('#8e8ca8'), [])
  const dayFog = useMemo(() => new T.Color('#d9cbb8'), [])
  const anchor = useMemo(() => vec(0, 0, 0), [])
  const smoothPtr = useMemo(() => new T.Vector2(0, 0), [])

  // Subtle interactive click feedback: flash hero headlights!
  const triggerFlash = () => {
    flashTimer.current = 0.65
  }

  useEffect(() => {
    // Brief headlight flash pulse when switching courses in Scene 02
    if (stage === 1) flashTimer.current = 0.45
  }, [gear, stage])

  useFrame(({ camera, gl, scene, size, pointer, setDpr }, dt) => {
    const clampedDt = Math.min(dt, 0.05)
    const cam = camera as T.PerspectiveCamera
    const rate = 1 - Math.exp(-clampedDt * 7.2)
    const prog = useTour.getState().progress
    if (clock.current === 0) {
      t.current = prog
      requestAnimationFrame(onReady)
    }
    clock.current += clampedDt
    if (flashTimer.current > 0) {
      flashTimer.current = Math.max(0, flashTimer.current - clampedDt)
      beamBoost.current = 1 + Math.sin((flashTimer.current / 0.65) * Math.PI * 3) * 0.55
    } else {
      beamBoost.current = 1
    }

    const p = (t.current = T.MathUtils.lerp(t.current, prog, rate))
    const day = smooth(p, 0.06, 0.77)
    const f = smooth(p, 0.1, 0.81)
    const u = 0.06 * smooth(p, 0.08, 0.24) + 0.94 * f

    const location = track.getPointAt(u)
    const heading = track.getTangentAt(u)
    const bend = track.getTangentAt(Math.min(1, u + 0.032))
    const rawSteer = Math.atan2(bend.x * heading.z - bend.z * heading.x, bend.dot(heading))
    const du = Math.abs(u - prevU.current) / Math.max(0.0001, clampedDt)
    prevU.current = u

    travel.current = track.getLength() * u
    steer.current = clamp(rawSteer, -0.42, 0.42)
    lean.current = bike ? clamp(-steer.current * 0.35 * Math.min(1, du * 4), -0.18, 0.18) : 0
    // Flare brake lights gently as car approaches & pauses at RTO curb stop
    braking.current = p > 0.66 && p < 0.79 ? smooth(p, 0.66, 0.71) : du < 0.04 && p > 0.15 ? 0.55 : 0
    // Turn indicator active on bends
    signal.current = Math.abs(rawSteer) > 0.16 && p < 0.72 ? 1 : 0

    car.current.position.copy(location)
    car.current.rotation.y = Math.atan2(heading.x, heading.z)

    // Smooth camera rail + subtle parallax + framing lift
    smoothPtr.x = T.MathUtils.lerp(smoothPtr.x, pointer.x, 1 - Math.exp(-clampedDt * 4.5))
    smoothPtr.y = T.MathUtils.lerp(smoothPtr.y, pointer.y, 1 - Math.exp(-clampedDt * 4.5))
    const view = cameraRail.getPoint(p)
    const lift = smooth(p, 0.69, 0.865)
    const course = smooth(p, 0.13, 0.215) * (1 - smooth(p, 0.29, 0.38))
    const rtoPull = smooth(p, 0.63, 0.705) * (1 - smooth(p, 0.73, 0.8))
    // Keep RTO · PUNE sign completely uncropped below top header nav in Scene 04!
    view.y -= rtoPull * 0.65
    view.z += rtoPull * 2.15
    const look = location
      .clone()
      .add(vec(0, bike ? 0.72 : 0.94 + rtoPull * 0.72, 0))
      .lerp(vec(10, 0, 5.2), lift)
    const shift = (gear - 1) * course * 0.72
    anchor.x = T.MathUtils.lerp(anchor.x, shift, rate)
    view.x += anchor.x + smoothPtr.x * 0.14
    view.y += smoothPtr.y * 0.08
    if (p < 0.105) view.z += 0.42 * Math.exp(-clock.current * 1.9)
    const aspect = size.width / size.height
    cam.position.copy(view)
    cam.lookAt(look)
    cam.fov = (29 + 8.5 * smooth(p, 0.09, 0.35) + 9 * lift + rtoPull * 4.5) * Math.max(1, 1.58 / aspect)
    cam.setViewOffset(size.width, size.height, -size.width * (0.195 - 0.036 * lift), -size.height * 0.015, size.width, size.height)
    cam.updateProjectionMatrix()

    scene.userData.day = day

    // 3-stage cinematic lighting evolution: Blue Hour -> First Light -> Golden Morning
    const key = sun.current
    key.intensity = (alternate ? 1.15 : 1.48) + day * 2.95
    key.color.copy(cool).lerp(firstWarm, smooth(p, 0.05, 0.38)).lerp(dayWarm, smooth(p, 0.38, 0.82))
    key.position.set(-15, 13 + day * 14, 17)
    key.target.position.set(10, 0, 5.5)
    key.target.updateMatrixWorld()

    // Opposite cool rim light for crisp vehicle & foliage silhouette separation
    rim.current.intensity = 0.75 + 0.55 * (1 - day)
    fill.current.intensity = 0.5 + day * 0.52

    scene.environmentIntensity = (alternate ? 0.62 : 0.58) + day * 0.22
    scene.environmentRotation.y = 0.28 + 0.36 * f + smoothPtr.x * 0.03

    // Refined atmospheric fog (blue-hour slate -> cool twilight haze -> soft cream-blue distance separation)
    const fog = scene.fog as T.Fog
    fog.color.copy(blueFog).lerp(firstFog, smooth(day, 0, 0.55)).lerp(dayFog, smooth(day, 0.45, 1))
    fog.near = 18 + lift * 28
    fog.far = 68 + lift * 48

    // Headlight spotlight + tapered volumetric beam cones (visible immediately on frame 1!)
    const beamVis = (1 - 0.82 * day) * beamBoost.current
    if (headSpot.current) {
      headSpot.current.intensity = (bike ? 9 : 18) * beamVis
      headTarget.position.set(0, 0.05, 7.5)
      headSpot.current.target = headTarget
    }
    beams.current.visible = !bike
    beams.current.children.forEach((g) => {
      const m = g.children[0] as T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>
      m.material.opacity = 0.42 * beamVis
    })

    const s = stats.current
    s.time += dt
    s.frames++
    if (s.time >= 1) {
      const fps = Math.round(s.frames / s.time)
      gl.domElement.dataset.perf = JSON.stringify({
        fps,
        calls: scene.userData.calls ?? gl.info.render.calls,
        triangles: scene.userData.triangles ?? gl.info.render.triangles,
        dpr: gl.getPixelRatio(),
        tier,
        p: p.toFixed(3),
      })
      if (fps < 28 && ++s.slow === 3 && tier === 'high') setDpr(0.85)
      s.frames = s.time = 0
    }
  })

  return (
    <>
      <ReflectionStage envSize={config.envSize} />
      <Sky linearOutput={config.composer} />
      <HorizonHills />
      {config.motes && <DawnMotes />}
      <color attach="background" args={['#2b3850']} />
      <fog attach="fog" args={['#344869', 18, 72]} />

      <hemisphereLight ref={fill} color="#adcfff" groundColor="#5c4d49" />
      <directionalLight
        ref={sun}
        color="#ffddaa"
        castShadow
        shadow-mapSize={[config.shadowSize, config.shadowSize]}
        shadow-radius={config.shadowRadius}
        shadow-camera-near={0.5}
        shadow-camera-far={90}
        shadow-camera-left={-38}
        shadow-camera-right={38}
        shadow-camera-top={36}
        shadow-camera-bottom={-36}
        shadow-bias={-0.00025}
        shadow-normalBias={0.025}
      />
      {/* Cool sky rim light opposite the sun for Pixar warm-key / cool-rim separation */}
      <directionalLight ref={rim} position={[22, 12, -16]} color="#8bb8ff" intensity={0.9} />

      {/* Warm garage interior sodium spill + cool cyan diagnostic screen bounce */}
      <pointLight position={[-0.3, 3.05, -4.6]} intensity={42} distance={10} decay={2} color="#ff9634" />
      <pointLight position={[1.42, 1.35, -5.8]} intensity={6.5} distance={4.5} decay={2} color="#53d0ff" />
      <pointLight position={[4.5, 4.4, 3]} intensity={18} distance={8} decay={2} color="#adcfff" />
      <pointLight position={[-2.55, 2.76, -1.3]} intensity={6} distance={4.5} decay={2} color="#ffad58" />
      <pointLight position={[2.25, 2.86, -1.1]} intensity={10} distance={5.5} decay={2} color="#ffc078" />

      <Tarmac />
      <Campus />
      <Parts kit={kit} />
      <Shutter progressRef={t} />

      {/* Soft grounded ambient pools & doorway wall sconce halos */}
      <Soft x={-2.55} y={2.76} z={-1.54} w={1.55} d={1.55} tint="#ffaf60" glow opacity={0.36} />
      <Soft x={2.55} y={2.76} z={-1.54} w={1.55} d={1.55} tint="#ffaf60" glow opacity={0.34} />
      <Soft x={0} y={0.011} z={-2.15} w={9.2} d={1.1} opacity={0.56} />
      <Soft x={-2.3} z={1} w={1.45} d={2.7} />
      <Soft x={2.97} z={-0.42} w={2.3} d={1.2} />
      <Sign text="07" x={2.55} y={2.06} z={-1.785} w={0.45} h={0.44} bg={yellow} fg={ink} />
      <Sign text="FIRSTGEAR" x={0} y={3.77} z={-1.766} w={3.62} h={0.58} fg={cream} emissive />
      <Sign text="06" x={-5.08} y={2} z={-2.207} w={1.47} h={1.08} bg="#3b454f" />

      <group ref={car} onClick={triggerFlash}>
        <Vehicle
          travel={travel}
          steer={steer}
          lean={lean}
          braking={braking}
          signal={signal}
          beamBoost={beamBoost}
          scooter={bike}
          color={stage === 0 ? '#f59c14' : [undefined, '#f59c14', '#dd4b22', '#6482ae'][gear]}
        />
        {/* Grounded dual-layer contact AO shadow beneath chassis & tyres */}
        <Soft w={bike ? 1.25 : 3.0} d={bike ? 2.55 : 5.1} opacity={0.78} />
        <Soft w={bike ? 0.92 : 2.08} d={bike ? 1.9 : 4.02} y={0.022} opacity={0.94} />
        {/* Real non-shadow headlight spotLight casting warm dawn illumination on cones & asphalt */}
        <primitive object={headTarget} />
        <spotLight
          ref={headSpot}
          position={[0, 0.72, 2.08]}
          angle={0.56}
          penumbra={0.85}
          distance={14}
          decay={1.6}
          intensity={18}
          color="#ffe6b2"
        />
        {/* Tapered soft volumetric headlight projection planes on road */}
        <group ref={beams}>
          {[-1, 1].map((i) => (
            <group key={i}>
              <mesh position={[i * 0.54, 0.032, 4.4]} rotation-x={-Math.PI / 2}>
                <planeGeometry args={[1.65, 5.2]} />
                <meshBasicMaterial
                  map={beamTex}
                  color="#ffd995"
                  transparent
                  opacity={0.42}
                  depthWrite={false}
                  blending={T.AdditiveBlending}
                  toneMapped={false}
                />
              </mesh>
              <Soft x={i * 0.51} z={2.08} y={0.62} w={0.72} d={0.72} glow tint="#ffe2a8" opacity={0.45} />
            </group>
          ))}
        </group>
        {/* Crisp individual wheel contact occlusion shadows */}
        {[-1, 1].map((i) => (
          <group key={i}>
            {[-1, 1].map((j) => (
              <Soft key={j} x={bike ? 0 : 0.76 * j} y={0.025} z={(bike ? 0.65 : 1.26) * i} w={bike ? 0.34 : 0.54} d={0.86} opacity={0.95} />
            ))}
          </group>
        ))}
      </group>

      {config.composer && <Composer bloom={config.bloom} />}
    </>
  )
}

export default function World({ onReady, onFail }: Props) {
  const tier = useQuality((s) => s.tier)
  const config = useMemo(() => getQualityConfig(tier), [tier])
  const [awake, wake] = useState(true)
  useEffect(() => {
    function change() {
      wake(!document.hidden)
    }
    document.addEventListener('visibilitychange', change)
    return () => document.removeEventListener('visibilitychange', change)
  }, [])
  return (
    <Canvas
      shadows="percentage"
      dpr={config.dpr}
      frameloop={awake ? 'always' : 'never'}
      camera={{ near: 0.08, far: 180 }}
      gl={{
        antialias: true,
        powerPreference: 'high-performance',
        toneMapping: alternate ? T.AgXToneMapping : T.ACESFilmicToneMapping,
      }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', onFail)
        gl.toneMappingExposure = alternate ? 1.32 : 1.04
      }}
    >
      <Stage onReady={onReady} />
    </Canvas>
  )
}
