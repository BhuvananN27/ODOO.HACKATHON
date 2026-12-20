import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

import { brightwork, cabin, wheelTrim } from './Coachwork'
import { createDashboardTexture } from './Textures'

type VehicleProps = {
  scooter?: boolean
  color?: string
  lights?: boolean
  fleet?: boolean
  travel?: RefObject<number>
  steer?: RefObject<number>
  lean?: RefObject<number>
  braking?: RefObject<number>
  signal?: RefObject<number>
  beamBoost?: RefObject<number>
}

const paint: Record<string, [string, number, number]> = {
  glass: ['#0e1d2b', 0.42, 0.06],
  alloy: ['#ccd5dc', 0.88, 0.22],
  steel: ['#6e7a88', 0.72, 0.34],
  trim: ['#16191f', 0.08, 0.62],
  lightRed: ['#cf1614', 0.36, 0.18],
  lightWhite: ['#f4f4ef', 0.38, 0.16],
  lightAmber: ['#ff7812', 0.25, 0.18],
  ivory: ['#fffaf0', 0.04, 0.26],
  interior: ['#4a3126', 0.02, 0.76],
  lamp: ['#fff7dc', 0.35, 0.12],
}

// Zero-UV procedural metallic-flake normal perturbation + subtle curvature sheen
// so the curved clearcoated bodywork sparkles like real automotive metallic enamel
// even though the Meshopt GLBs ship without UV coordinates.
const metallicFlake: T.Material['onBeforeCompile'] = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vFgObjPos;`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>\nvFgObjPos = position;`)
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
       varying vec3 vFgObjPos;
       float fgHash3(vec3 p) {
         p = fract(p * 0.3183099 + 0.1);
         p *= 17.0;
         return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
       }`,
    )
    .replace(
      '#include <roughnessmap_fragment>',
      `#include <roughnessmap_fragment>
       float fgCell = fgHash3(floor(vFgObjPos * 420.0));
       roughnessFactor = clamp(roughnessFactor + (fgCell - 0.5) * 0.028, 0.16, 0.42);`,
    )
    .replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
       vec3 fgFlakePos = floor(vFgObjPos * 480.0);
       vec3 fgJit = vec3(fgHash3(fgFlakePos), fgHash3(fgFlakePos + 13.7), fgHash3(fgFlakePos + 29.3)) - 0.5;
       normal = normalize(normal + fgJit * 0.011);`,
    )
    .replace(
      '#include <dithering_fragment>',
      `float fgFres = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.2);
       gl_FragColor.rgb += vec3(1.0, 0.88, 0.68) * fgFres * 0.055;
       #include <dithering_fragment>`,
    )
}

// Tinted two-sided automotive glazing shell: deepens dark tint at grazing angles
// and preserves crisp sky/strip specular reflections without a costly transmission pass.
const tintGlass: T.Material['onBeforeCompile'] = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `float incidence = saturate(dot(normal, geometryViewDir));
     float rim = pow(1.0 - incidence, 3.0);
     diffuseColor.a = clamp(diffuseColor.a + 0.44 * rim, 0.0, 0.96);
     outgoingLight += totalSpecular * (1.0 - diffuseColor.a) * 1.18;
     outgoingLight += vec3(0.42, 0.62, 0.88) * rim * 0.09;
     #include <opaque_fragment>`,
  )
}

const joined = new WeakMap<T.Object3D, T.BufferGeometry>()
function park(scene: T.Object3D) {
  const cached = joined.get(scene)
  if (cached) return cached
  const pieces: T.BufferGeometry[] = []
  scene.updateMatrixWorld()
  scene.traverse((node) => {
    if (
      !(node instanceof T.Mesh) ||
      ['enamel', 'glass', 'lamp', 'lightWhite'].includes(node.name)
    )
      return
    const part = node.geometry.clone().applyMatrix4(node.matrixWorld)
    if (node.name.startsWith('wheel') && node.position.x !== 0) part.translate(0, -0.006, 0)
    const tint = new T.Color(paint[node.name.split('_').pop()!]?.[0] || '#1b1f26')
    const colors = new T.BufferAttribute(new Float32Array(part.attributes.position.count * 3), 3)
    for (let i = 0; i < colors.count; i++) colors.setXYZ(i, tint.r, tint.g, tint.b)
    pieces.push(part.setAttribute('color', colors))
  })
  const fused = mergeGeometries(pieces, false)
  joined.set(scene, fused)
  return fused
}

function Markings({ fleet, lights }: { fleet: boolean; lights: boolean }) {
  const [sign, plate] = useMemo(
    () =>
      (fleet ? ['L'] : ['L', 'MH 12 FG 0007']).map((text, i) => {
        const c = document.createElement('canvas')
        c.width = i ? 768 : 640
        c.height = i ? 192 : 196
        const ctx = c.getContext('2d')!
        ctx.fillStyle = '#fdf8ec'
        ctx.fillRect(0, 0, c.width, c.height)
        if (i) {
          // Subtle embossed border on IND licence plate
          ctx.strokeStyle = '#2b303a'
          ctx.lineWidth = 6
          ctx.strokeRect(5, 5, c.width - 10, c.height - 10)
          ctx.fillStyle = '#085691'
          ctx.fillRect(8, 8, 60, c.height - 16)
          ctx.fillStyle = '#fff'
          ctx.font = 'bold 26px Arial'
          ctx.textAlign = 'center'
          ctx.fillText('IND', 38, 158)
          ctx.strokeStyle = '#d4af37'
          ctx.lineWidth = 3
          ctx.beginPath()
          ctx.arc(38, 62, 16, 0, Math.PI * 2)
          ctx.stroke()
          ctx.fillStyle = '#11141a'
          ctx.font = '900 94px "Inter Tight", Arial'
          ctx.fillText(text, 412, 130, 646)
        } else {
          ctx.strokeStyle = '#1e2228'
          ctx.lineWidth = 6
          ctx.strokeRect(3, 3, c.width - 6, c.height - 6)
          ctx.textAlign = 'center'
          ctx.fillStyle = '#cf241c'
          ctx.font = '900 186px "Bricolage Grotesque", Arial'
          ctx.fillText(text, c.width / 2, 162, 160)
          for (let n = 0; n < 8; n++) {
            for (let j = 0; j < 2; j++) {
              if ((n + j) % 2 === 0) {
                ctx.fillStyle = '#181c22'
                for (const x of [14, 444]) ctx.fillRect(x + n * 23, 76 + j * 23, 23, 23)
              }
            }
          }
        }
        const t = new T.CanvasTexture(c)
        t.colorSpace = T.SRGBColorSpace
        t.anisotropy = 4
        return t
      }),
    [fleet],
  )
  useEffect(
    () => () => {
      sign.dispose()
      plate?.dispose()
    },
    [sign, plate],
  )
  const decal = useMemo(() => {
    if (fleet) return null
    const c = document.createElement('canvas')
    c.width = 1024
    c.height = 188
    const ctx = c.getContext('2d')!
    ctx.clearRect(0, 0, c.width, c.height)
    ctx.fillStyle = '#13161b'
    ctx.font = 'italic 900 174px "Inter Tight", Arial'
    ctx.fillText('FirstGear', 224, 152, 780)
    ctx.save()
    ctx.scale(4.6, 4.6)
    ctx.fill(new Path2D('M0 36 13 2h35l-3 8H20L10 36zm15 0 8-21h19l-3 8H29l-5 13z'))
    ctx.restore()
    const map = new T.CanvasTexture(c)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    return map
  }, [fleet])
  const dash = useMemo(() => (fleet ? null : createDashboardTexture()), [fleet])
  useEffect(
    () => () => {
      decal?.dispose()
      dash?.dispose()
    },
    [decal, dash],
  )
  return (
    <>
      {[1, -1].map((d) => (
        <group key={d} rotation-y={d < 0 ? Math.PI : 0}>
          <mesh position={[0, 1.658, 0.1085 - 0.34 * d]}>
            <planeGeometry args={[0.648, 0.198]} />
            <meshStandardMaterial
              map={sign}
              roughness={0.38}
              emissive="#ffe2b0"
              emissiveMap={sign}
              emissiveIntensity={fleet ? 0.15 : lights ? 0.56 : 0.14}
            />
          </mesh>
          {!fleet && (
            <mesh position={[0.905, 0.52, 0.102 * d]} rotation-y={Math.PI / 2}>
              <planeGeometry args={[0.824, 0.148]} />
              <meshStandardMaterial
                map={decal}
                transparent
                depthWrite={false}
                roughness={0.28}
                metalness={0.18}
              />
            </mesh>
          )}
          {!fleet && (
            <mesh position={[0, 0.37, d === 1 ? 2.04 : 2.036]}>
              <planeGeometry args={[0.506, 0.12]} />
              <meshStandardMaterial map={plate} roughness={0.42} metalness={0.08} />
            </mesh>
          )}
        </group>
      ))}
      {!fleet && dash && (
        <mesh position={[-0.359, 1.008, 0.375]} rotation-x={-0.18} rotation-y={Math.PI}>
          <planeGeometry args={[0.25, 0.072]} />
          <meshBasicMaterial map={dash} toneMapped={false} />
        </mesh>
      )}
    </>
  )
}

function Trim({ scooter }: { scooter: boolean }) {
  const exterior = useMemo(() => brightwork(scooter), [scooter])
  const inside = useMemo(() => (scooter ? null : cabin()), [scooter])
  useEffect(
    () => () => {
      exterior.dispose()
      inside?.dispose()
    },
    [exterior, inside],
  )
  return (
    <>
      <mesh geometry={exterior} receiveShadow>
        <meshStandardMaterial vertexColors metalness={0.55} roughness={0.3} />
      </mesh>
      {inside && (
        <mesh geometry={inside} receiveShadow>
          <meshStandardMaterial vertexColors roughness={0.78} />
        </mesh>
      )}
    </>
  )
}

export default function Vehicle({
  scooter = false,
  color = '#f59c14',
  lights = true,
  fleet = false,
  travel,
  steer,
  lean,
  braking,
  signal,
  beamBoost,
}: VehicleProps) {
  const { scene } = useGLTF(scooter ? '/models/scooter.glb' : '/models/compact.glb', false)
  const wheels = useRef(new Set<T.Mesh>())
  const shell = useRef<T.Group>(null!)
  const headlight = useRef<T.MeshStandardMaterial>(null)
  const taillight = useRef<T.MeshStandardMaterial>(null)
  const blinker = useRef<T.MeshStandardMaterial>(null)
  const clockRef = useRef(0)
  const lastTravel = useRef(0)
  const pitchRef = useRef(0)
  const rollRef = useRef(0)
  const parked = fleet && !travel
  const rim = useMemo(() => (fleet || scooter ? null : wheelTrim()), [fleet, scooter])
  useEffect(() => () => rim?.dispose(), [rim])
  const radius = scooter ? 0.243 : 0.304
  const pivot = scooter ? 0 : radius

  useFrame((_, dt) => {
    clockRef.current += dt
    const t = clockRef.current
    const boost = beamBoost?.current ?? 1
    if (!fleet && headlight.current) {
      // Headlights come alive immediately with a crisp warm ignition settle so frame 1 glows!
      const warm = T.MathUtils.smoothstep(t, 0, 0.35)
      const base = 0.68 + 0.32 * warm
      headlight.current.emissiveIntensity = lights ? 4.4 * base * boost : 0.15
    }
    if (!fleet && taillight.current) {
      const brakeVal = braking?.current ?? 0
      taillight.current.emissiveIntensity = lights
        ? 0.95 + brakeVal * 3.8
        : brakeVal * 3.4
    }
    if (!fleet && blinker.current) {
      const sig = signal?.current ?? 0
      const pulse = sig > 0.1 ? (Math.sin(t * 7.2) > 0 ? 1 : 0.08) : 0.15
      blinker.current.emissiveIntensity = sig > 0.1 ? 3.8 * pulse : 0.12
    }
    if (!travel) return
    const dist = travel.current
    const vel = dt > 0.0001 ? (dist - lastTravel.current) / dt : 0
    lastTravel.current = dist
    const steerVal = steer?.current || 0
    const brakeVal = braking?.current || 0

    // Subtle heavy-vehicle suspension heave, cornering body roll, and braking nose-dive
    const targetRoll = scooter
      ? lean?.current || 0
      : T.MathUtils.clamp(-steerVal * Math.min(1, Math.abs(vel) * 0.2) * 0.095, -0.04, 0.04)
    const targetPitch = scooter ? 0 : T.MathUtils.clamp(brakeVal * 0.018, -0.02, 0.02)
    const damp = 1 - Math.exp(-dt * 10)
    rollRef.current = T.MathUtils.lerp(rollRef.current, targetRoll, damp)
    pitchRef.current = T.MathUtils.lerp(pitchRef.current, targetPitch, damp)
    const heave = scooter
      ? 0
      : Math.sin(dist * 2.15) * 0.004 * Math.min(1, Math.abs(vel) * 0.3)
    shell.current.rotation.z = rollRef.current
    shell.current.rotation.x = pitchRef.current
    shell.current.position.y = pivot + heave

    for (const m of wheels.current) {
      m.rotation.set(dist / radius, m.position.z > 0 ? steerVal : 0, 0, 'YXZ')
    }
  })

  function part(m: T.Object3D) {
    if (!(m instanceof T.Mesh)) return null
    const key = m.name.split('_').pop()!
    if (parked && !['enamel', 'glass', 'lamp', 'lightWhite'].includes(key)) return null
    const wheel = m.name.startsWith('wheel')
    const [tint, metalness, roughness] = paint[key] || [color, 0.36, 0.27]
    const lamp = key === 'lamp' || (scooter && key === 'lightWhite')
    const tail = key === 'lightRed'
    const amber = key === 'lightAmber'
    const glass = key === 'glass'
    return (
      <mesh
        key={m.name}
        name={m.name}
        castShadow={!glass}
        receiveShadow
        geometry={m.geometry}
        position={[m.position.x, m.position.y - (wheel && !scooter ? 0.006 : 0), m.position.z]}
        ref={
          wheel
            ? (node) => {
                if (!node) return
                wheels.current.add(node)
                return () => {
                  wheels.current.delete(node)
                }
              }
            : undefined
        }
      >
        {key === 'enamel' ? (
          fleet ? (
            <meshPhysicalMaterial
              color={color}
              roughness={0.28}
              metalness={0.44}
              clearcoat={0.86}
              clearcoatRoughness={0.14}
              envMapIntensity={1.15}
            />
          ) : (
            <meshPhysicalMaterial
              color={color}
              roughness={0.24}
              metalness={0.56}
              clearcoat={1.0}
              clearcoatRoughness={0.065}
              envMapIntensity={1.38}
              onBeforeCompile={metallicFlake}
              customProgramCacheKey={() => 'fg-metallic-flake-v1'}
            />
          )
        ) : glass ? (
          fleet ? (
            <meshPhysicalMaterial
              color="#0e2030"
              roughness={0.2}
              metalness={0.18}
              clearcoat={0.72}
              clearcoatRoughness={0.18}
              envMapIntensity={0.85}
            />
          ) : (
            <meshPhysicalMaterial
              color="#0c1b29"
              roughness={0.06}
              metalness={0.12}
              ior={1.54}
              transparent
              opacity={0.53}
              side={T.DoubleSide}
              depthWrite={false}
              envMapIntensity={1.7}
              onBeforeCompile={tintGlass}
              customProgramCacheKey={() => 'fg-tint-glass-v1'}
            />
          )
        ) : (
          <meshStandardMaterial
            ref={
              !fleet
                ? lamp
                  ? headlight
                  : tail
                    ? taillight
                    : amber
                      ? blinker
                      : undefined
                : undefined
            }
            color={wheel && key === 'trim' ? '#14171c' : tint}
            metalness={metalness}
            roughness={wheel && key === 'trim' ? 0.84 : roughness}
            emissive={
              lamp ? '#ffefc4' : tail ? '#d81608' : amber ? '#ff7a08' : '#000000'
            }
            emissiveIntensity={
              lamp
                ? lights
                  ? fleet
                    ? 3.8
                    : 3.6
                  : 0.12
                : tail
                  ? lights
                    ? 0.95
                    : 0.25
                  : amber
                    ? 0.12
                    : 0
            }
            toneMapped={!(lamp || tail)}
          />
        )}
        {wheel && key === 'alloy' && rim && (
          <mesh geometry={rim} rotation-y={m.position.x < 0 ? Math.PI : 0}>
            <meshStandardMaterial vertexColors metalness={0.62} roughness={0.34} />
          </mesh>
        )}
      </mesh>
    )
  }

  return (
    <>
      {parked && (
        <mesh castShadow receiveShadow geometry={park(scene)}>
          <meshStandardMaterial vertexColors roughness={0.48} metalness={0.22} />
        </mesh>
      )}
      <group ref={shell} position-y={pivot}>
        <group position-y={-pivot}>
          {scene.children.map((m) => (scooter || !m.name.startsWith('wheel') ? part(m) : null))}
          {!fleet && <Trim scooter={scooter} />}
          {!scooter && <Markings fleet={fleet} lights={lights} />}
        </group>
      </group>
      {!scooter &&
        !parked &&
        scene.children.map((m) => (m.name.startsWith('wheel') ? part(m) : null))}
    </>
  )
}
