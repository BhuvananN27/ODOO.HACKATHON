import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as T from 'three'
import { Kit, Parts, Sign, Soft, Tarmac, ink, yellow, cream, metal, rubber } from './Set'
import { createStencilTexture } from './Textures'
import Vehicle from './Vehicle'
import { SafeScene, canRender } from './Landing'

type ID = number | string
type Props = {
  plan: React.ReactNode
  targets: number[]
  fallback: () => void
  vehicles: { id: ID; type: string; name: string; status: string; plate?: string; instructorName?: string }[]
  selected: ID | null | undefined
  onSelect: (id: any) => void
}

const bay = (i: number): [number, number] => [((i % 6) - 2.5) * 3.35, Math.floor(i / 6) * 6.2 - 6.1]

// Workshop-specific enclosed reflection probe so fleet enamel gleams cleanly
function GarageReflectionStage() {
  const { gl, scene } = useThree()
  useLayoutEffect(() => {
    const stage = new T.Scene()
    stage.background = new T.Color(0.08, 0.11, 0.16)
    const geo = new T.BoxGeometry()
    const mats: T.MeshBasicMaterial[] = []
    const strip = (x: number, y: number, z: number, w: number, h: number, d: number, r: number, g: number, b: number) => {
      const m = new T.MeshBasicMaterial({ color: new T.Color(r, g, b) })
      mats.push(m)
      const mesh = new T.Mesh(geo, m)
      mesh.position.set(x, y, z)
      mesh.scale.set(w, h, d)
      stage.add(mesh)
    }
    strip(0, -2, 0, 40, 0.1, 40, 0.04, 0.05, 0.07)
    for (let i = -2; i <= 2; i++) strip(i * 4.5, 6.5, 0, 0.55, 0.15, 22, 4.8, 5.6, 6.8)
    strip(0, 4.5, -10, 22, 0.4, 0.3, 9.5, 6.4, 3.2)
    strip(-12, 3.0, 0, 0.3, 2.5, 20, 0.5, 0.72, 1.1)
    strip(12, 3.0, 0, 0.3, 2.5, 20, 1.1, 0.85, 0.6)
    const pmrem = new T.PMREMGenerator(gl)
    const target = pmrem.fromScene(stage, 0.02, 0.1, 60, { size: 128 })
    const prev = scene.environment
    scene.environment = target.texture
    geo.dispose()
    mats.forEach((m) => m.dispose())
    pmrem.dispose()
    return () => {
      scene.environment = prev
      target.dispose()
    }
  }, [gl, scene])
  return null
}

function Workshop({
  vehicles,
  targets,
  selected,
  onSelect,
  focus,
  setFocus,
  ready,
}: Props & {
  ready: () => void
  focus: boolean
  setFocus: (v: boolean) => void
}) {
  const drawn = useRef(false)
  useEffect(() => {
    drawn.current = false
  }, [vehicles.length])

  const rows = Math.max(3, Math.ceil(vehicles.length / 6))
  const depth = Math.max(21.2, rows * 6.2 + 8.8)
  const centerZ = (rows - 3) * 3.1

  const kit = useMemo(() => {
    const k = new Kit(),
      b = k.box
    // Painted bay dividers, wheel stops & concrete perimeter curb
    for (let row = 0; row < rows; row++) {
      const z = bay(row * 6)[1]
      for (let i = 0; i < 7; i++) b((i - 3) * 3.35, 0.016, z, 0.068, 0.02, 5.05, cream)
      b(0, 0.015, z - 2.55, 20.2, 0.02, 0.068, cream)
      for (let i = 0; i < 6; i++) {
        const x = bay(i)[0]
        b(x, 0.088, z - 2.26, 1.72, 0.176, 0.21, yellow)
        for (const d of [-0.5, 0, 0.5]) b(x + d, 0.098, z - 2.26, 0.16, 0.19, 0.22, ink)
      }
    }

    // Enclosed architectural workshop backdrop: back service wall, I-beams, gantry strips & workshop props
    b(0, 1.75, -9.6, 24.4, 3.5, 0.45, '#202834')
    b(0, 1.05, -9.35, 24.2, 0.24, 0.08, yellow)
    b(0, 3.6, -9.55, 24.8, 0.34, 1.35, '#465260')
    b(0, 3.82, -9.55, 25.0, 0.14, 1.5, '#2c3542')

    for (let i = -3; i <= 3; i++) {
      const cx = i * 3.35
      b(cx, 1.75, -9.16, 0.24, 3.5, 0.3, '#6e7b8a')
      b(cx, 0.55, -9.04, 0.28, 1.1, 0.12, yellow)
      k.light(cx, 3.12, -8.94, 0.16, 0.44, 0.1, '#ffe4a8')
      b(cx, 3.45, -8.4, 0.18, 0.14, 1.8, '#3d4754')
    }
    for (const tx of [-7.5, 7.5]) {
      b(tx, 0.58, -8.95, 1.2, 1.12, 0.65, '#ad331a')
      b(tx, 1.18, -8.95, 1.26, 0.08, 0.7, ink)
      for (let j = 0; j < 4; j++) b(tx, 0.25 + j * 0.2, -8.61, 0.96, 0.04, 0.03, metal)
    }
    for (const ox of [-5.2, 5.2]) {
      for (let j = 0; j < 3; j++) k.rod(ox, 0.13 + j * 0.25, -8.95, 0.34, 0.23, rubber)
    }
    for (const x of [-11.3, 11.3]) {
      b(x, 0.48, centerZ, 0.52, 0.96, depth - 0.6, '#232b36')
      b(x, 0.99, centerZ, 0.58, 0.09, depth - 0.6, '#505c6c')
      b(x, 0.22, centerZ, 0.56, 0.12, depth - 0.8, yellow)
      for (let i = 0; i < 8; i++) k.cone(x * 0.935, i * 2.32 - 8.1)
    }
    b(0, -0.18, centerZ, 32, 0.34, depth + 7, '#171c24')
    for (const lx of [-6.6, -2.2, 2.2, 6.6]) {
      k.light(lx, 3.36, -8.92, 3.1, 0.05, 0.14, '#ffe5b0')
    }
    return k
  }, [rows, depth, centerZ])

  const hazardTex = useMemo(() => createStencilTexture('hazard'), [])
  const bayTexes = useMemo(
    () => vehicles.map((v, i) => createStencilTexture('bay', v.type === 'scooter' ? 'S' + Math.max(1, i - 11) : String(i + 1).padStart(2, '0'))),
    [vehicles],
  )
  useEffect(
    () => () => {
      hazardTex.dispose()
      bayTexes.forEach((t) => t.dispose())
    },
    [hazardTex, bayTexes],
  )

  const aim = useRef(new T.Vector3(0, 0.2, 0)),
    pos = useMemo(() => new T.Vector3(), []),
    target = useMemo(() => new T.Vector3(), [])
  const idx = vehicles.findIndex((v) => v.id === selected)

  useFrame(({ camera, size, invalidate, gl }, dt) => {
    gl.shadowMap.autoUpdate = false
    if (!drawn.current) {
      gl.shadowMap.needsUpdate = true
      drawn.current = true
      requestAnimationFrame(ready)
    }
    const [x, z] = idx >= 0 ? bay(idx) : [0, 0]
    const close = idx >= 0 && focus
    const aspect = size.width / Math.max(1, size.height)
    const distScale = Math.max(1, 1.32 / aspect, rows * 0.34)
    if (close) {
      const isScooter = vehicles[idx]?.type === 'scooter'
      pos.set(x + (isScooter ? 2.4 : 3.5), (isScooter ? 3.1 : 4.2) * Math.max(1, 1.32 / aspect), z + (isScooter ? 4.4 : 6.4) * Math.max(1, 1.32 / aspect))
      target.set(x, isScooter ? 0.55 : 0.65, z + 0.25)
    } else {
      pos.set(0.001, 23.5 * distScale, 17.5 * distScale + centerZ * 0.4)
      target.set(0, 0.2, centerZ + 0.35)
    }
    const damp = matchMedia('(prefers-reduced-motion:reduce)').matches ? 1 : 1 - Math.exp(-Math.min(dt, 0.05) * 6.5)
    camera.position.lerp(pos, damp)
    aim.current.lerp(target, damp)
    camera.lookAt(aim.current)
    if (camera.position.distanceToSquared(pos) + aim.current.distanceToSquared(target) > 0.00001) {
      invalidate()
    }
  })

  return (
    <>
      <color attach="background" args={['#141922']} />
      <fog attach="fog" args={['#141922', 32, 68]} />
      <GarageReflectionStage />
      <hemisphereLight intensity={1.15} color="#c5deff" groundColor="#4b4754" />
      <directionalLight
        position={[-10, 16, 8]}
        intensity={2.45}
        color="#ffe5b8"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-radius={2.4}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        shadow-camera-far={55}
        shadow-bias={-0.0003}
        shadow-normalBias={0.025}
      />
      <directionalLight position={[12, 8, -10]} intensity={0.75} color="#7ea8eb" />
      <pointLight position={[0, 3.2, -7.2]} intensity={20} distance={14} decay={2} color="#ffbe70" />

      <Tarmac w={23.6} d={depth} z={centerZ} garage />
      <Parts kit={kit} />
      <Sign text="FIRSTGEAR   /   SERVICE" x={0} y={2.1} z={-9.3} w={6.2} h={0.7} emissive />

      <mesh rotation-x={-Math.PI / 2} position={[0, 0.018, centerZ + depth / 2 - 0.95]}>
        <planeGeometry args={[20.2, 0.28]} />
        <meshStandardMaterial map={hazardTex} roughness={0.6} />
      </mesh>

      {vehicles.map((v, i) => {
        const [x, z] = bay(i),
          s = v.type === 'scooter',
          fault = v.status === 'broken_down',
          active = i === idx
        const transfer = targets.includes(Number(v.id))
        const tint =
          v.status === 'in_garage'
            ? '#f3a84b'
            : v.status === 'retired'
              ? '#87909a'
              : fault
                ? '#ff5e3a'
                : active
                  ? yellow
                  : transfer
                    ? '#8dc9ff'
                    : '#3ed19f'
        return (
          <group
            key={v.id}
            position={[x, 0, z]}
            onClick={(e) => {
              e.stopPropagation()
              onSelect(v.id)
              setFocus(true)
            }}
            onPointerOver={(e) => {
              e.stopPropagation()
              document.body.style.cursor = 'pointer'
            }}
            onPointerOut={() => (document.body.style.cursor = '')}
          >
            <mesh rotation-x={-Math.PI / 2} position={[0, 0.022, s ? -1.65 : -1.9]}>
              <planeGeometry args={[0.92, 0.92]} />
              <meshBasicMaterial map={bayTexes[i]} transparent opacity={0.65} depthWrite={false} />
            </mesh>
            <Vehicle
              scooter={s}
              fleet
              color={v.name === 'Car 7' ? '#f59c14' : ['#dde3ea', '#417c91', '#cf562e', '#dfd7c5'][i % 4]}
              lights={active && v.status === 'operational'}
            />
            <Soft y={0.035} w={s ? 1.25 : 2.95} d={s ? 2.65 : 4.95} opacity={0.85} />
            <mesh position={[0, 0.055, 0]} rotation-x={-Math.PI / 2} scale={[1, s ? 1.05 : 1.56, 1]}>
              <ringGeometry args={[active ? 1.38 : 1.44, active ? 1.52 : 1.49, 56]} />
              <meshBasicMaterial color={tint} toneMapped={false} />
            </mesh>
            <group position={[0, 0.24, s ? 1.58 : 2.52]} rotation-x={-1.08}>
              <Sign
                text={
                  (fault ? '!  ' : active ? '›  ' : transfer ? '→ ' : '') +
                  (v.plate ? v.plate + ' · ' + (v.instructorName || 'No instructor') : v.name)
                }
                x={0}
                y={0}
                z={0}
                w={2.2}
                h={0.56}
                bg={active || fault || transfer ? tint : '#1a2029'}
                fg={active || fault || transfer ? ink : cream}
                solidBack
              />
            </group>
            <mesh position-y={0.65}>
              <boxGeometry args={[3.0, 1.4, 4.8]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </group>
        )
      })}
    </>
  )
}

export default function Fleet(props: Props) {
  const [loaded, setLoaded] = useState(false)
  const [live] = useState(canRender),
    [focus, setFocus] = useState(false)
  const el = useRef<HTMLDivElement>(null),
    [visible, setVisible] = useState(true)
  useEffect(() => {
    if (!live) props.fallback()
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    io.observe(el.current!)
    return () => {
      io.disconnect()
      document.body.style.cursor = ''
    }
  }, [])
  return (
    <div ref={el} style={{ position: 'relative', height: '100%', width: '100%', background: '#141922' }}>
      {live ? (
        <SafeScene onError={props.fallback}>
          <Canvas
            onCreated={({ gl }) => {
              gl.toneMappingExposure = 1.08
              gl.domElement.addEventListener('webglcontextlost', props.fallback, { once: true })
            }}
            frameloop={visible ? 'demand' : 'never'}
            shadows="percentage"
            dpr={[1, 1.5]}
            camera={{ position: [0, 23.5, 17.5], fov: 44 }}
            gl={{ antialias: true, toneMapping: T.ACESFilmicToneMapping }}
          >
            <Workshop ready={() => setLoaded(true)} {...props} focus={focus} setFocus={setFocus} />
          </Canvas>
          {!loaded ? (
            <div style={{ position: 'absolute', inset: 0 }}>{props.plan}</div>
          ) : (
            <button
              style={{
                position: 'absolute',
                top: 10,
                left: 10,
                background: 'rgba(17,22,30,0.88)',
                color: cream,
                padding: '8px 15px',
                minHeight: 40,
                fontSize: 13,
                fontFamily: 'var(--mono)',
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                border: '1px solid #586372',
                borderRadius: 5,
              }}
              onClick={() => setFocus(!focus)}
            >
              {focus ? 'All bays' : 'Focus bay'}
            </button>
          )}
        </SafeScene>
      ) : (
        <p style={{ padding: 20 }}>Opening the workshop plan…</p>
      )}
    </div>
  )
}
