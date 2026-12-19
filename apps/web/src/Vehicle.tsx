import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { VehicleFittings, finishPart } from './VehicleFittings'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type VehicleProps = {
  scooter?: boolean
  color?: string
  lights?: boolean
  fleet?: boolean
  travel?: RefObject<number>
  steer?: RefObject<number>
}

const paint: Record<string, [string, number, number]> = {
  glass: ['#213346', 0.65, 0.18],
  alloy: ['#d1d9e1', 0.76, 0.24],
  steel: ['#8b959e', 0.71, 0.33],
  trim: ['#191b20', 0.1, 0.58],
  lightRed: ['#b8150b', 0.19, 0.17],
  lightWhite: ['#eeeeeb', 0.45, 0.23],
  lightAmber: ['#ff7007', 0.27, 0.21],
  ivory: ['#fffcf4', 0.05, 0.3],
  interior: ['#5b3726', 0.01, 0.59],
  lamp: ['#b9c8d5', 0.7, 0.12],
}

// The compact model places a 304 mm tyre on a 310 mm axle.
function wheelScale(part: T.Object3D) {
  return part.name.startsWith('wheel') && part.position.x !== 0
    ? 0.31 / 0.304
    : 1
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
    const scale = wheelScale(node)
    const part = node.geometry
      .clone()
      .scale(1, scale, scale)
      .applyMatrix4(node.matrixWorld)
    const tint = new T.Color(paint[node.name.split('_').pop()!][0])
    const colors = new T.BufferAttribute(
      new Float32Array(part.attributes.position.count * 3),
      3,
    )
    for (let i = 0; i < colors.count; i++)
      colors.setXYZ(i, tint.r, tint.g, tint.b)
    pieces.push(part.setAttribute('color', colors))
  })
  const fused = mergeGeometries(pieces)
  joined.set(scene, fused)
  return fused
}

function Markings({ fleet }: { fleet: boolean }) {
  const [sign, plate] = useMemo(
    () =>
      (fleet ? ['L'] : ['L', 'MH 12 FG 0007']).map((text, i) => {
        const c = document.createElement('canvas')
        c.width = 512
        c.height = i ? 128 : 158
        const ctx = c.getContext('2d')!
        ctx.fillStyle = '#fffdf4'
        ctx.fillRect(0, 0, c.width, c.height)
        ctx.textAlign = 'center'
        ctx.fillStyle = i ? '#11141a' : '#ce271d'
        ctx.font = i ? '900 64px Arial' : '900 160px Arial'
        ctx.fillText(text, i ? 273 : 256, i ? 88 : 137, i ? 440 : 106)
        if (i) {
          ctx.fillStyle = '#085691'
          ctx.fillRect(0, 0, 42, 128)
          ctx.fillStyle = '#fff'
          ctx.font = 'bold 18px Arial'
          ctx.fillText('IND', 21, 106)
        } else {
          for (let n = 0; n < 8; n++)
            for (let j = 0; j < 2; j++) {
              if ((n + j) % 2 === 0) {
                ctx.fillStyle = '#191c22'
                for (const x of [1, 360])
                  ctx.fillRect(x + n * 19, 60 + j * 19, 19, 19)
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
    c.width = 768
    c.height = 140
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#161819'
    ctx.font = 'italic 900 131px "Inter Tight", Arial'
    ctx.fillText('FirstGear', 167, 115, 592)
    ctx.scale(3.5, 3.5)
    ctx.fill(
      new Path2D('M0 36 13 2h35l-3 8H20L10 36zm15 0 8-21h19l-3 8H29l-5 13z'),
    )
    const map = new T.CanvasTexture(c)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    return map
  }, [fleet])
  useEffect(() => () => decal?.dispose(), [decal])
  return (
    <>
      {[1, -1].map((d) => (
        <group key={d} rotation-y={d < 0 ? Math.PI : 0}>
          <mesh position={[0, 1.658, 0.1085 - 0.34 * d]}>
            <planeGeometry args={[0.645, 0.198]} />
            <meshStandardMaterial
              map={sign}
              roughness={0.48}
              emissive="#181612"
              emissiveMap={sign}
            />
          </mesh>
          {!fleet && (
            <mesh position={[0.905, 0.52, 0.102 * d]} rotation-y={Math.PI / 2}>
              <planeGeometry args={[0.824, 0.147]} />
              <meshStandardMaterial
                map={decal}
                transparent
                depthWrite={false}
                roughness={0.35}
              />
            </mesh>
          )}
          {!fleet && (
            <mesh position={[0, 0.37, d === 1 ? 2.039 : 2.036]}>
              <planeGeometry args={[0.504, 0.119]} />
              <meshStandardMaterial map={plate} roughness={0.5} />
            </mesh>
          )}
        </group>
      ))}
    </>
  )
}

export default function Vehicle({
  scooter = false,
  color = '#ffa514',
  lights = true,
  fleet = false,
  travel,
  steer,
}: VehicleProps) {
  const { scene } = useGLTF(
    scooter ? '/models/scooter.glb' : '/models/compact.glb',
    false,
  )
  const wheels = useRef(new Set<T.Mesh>())
  const parked = fleet && !travel
  const finish = useMemo(() => {
    const parts = new Map<T.Mesh, T.BufferGeometry>()
    if (!fleet)
      for (const m of scene.children) {
        if (
          m instanceof T.Mesh &&
          (m.name === 'enamel' ||
            (m.name.startsWith('wheel') && m.name.endsWith('_trim')))
        )
          parts.set(m, finishPart(m))
      }
    return parts
  }, [scene, fleet])
  useEffect(() => () => finish.forEach((g) => g.dispose()), [finish])
  useFrame(() => {
    if (!travel) return
    for (const m of wheels.current) {
      m.rotation.set(
        travel.current / (scooter ? 0.243 : 0.31),
        m.position.z > 0 ? steer?.current || 0 : 0,
        0,
        'YXZ',
      )
    }
  })
  return (
    <group>
      {parked && (
        <mesh castShadow receiveShadow geometry={park(scene)}>
          <meshStandardMaterial vertexColors roughness={0.46} metalness={0.2} />
        </mesh>
      )}
      {scene.children.map((m) => {
        if (!(m instanceof T.Mesh)) return null
        const key = m.name.split('_').pop()!
        if (parked && !['enamel', 'glass', 'lamp', 'lightWhite'].includes(key))
          return null
        const [tint, metalness, roughness] = paint[key] || [color, 0.3, 0.28]
        const scale = wheelScale(m)
        const lit =
          lights && (key === 'lamp' || (scooter && key === 'lightWhite'))
        return (
          <mesh
            key={m.name}
            name={m.name}
            castShadow={fleet || key !== 'glass'}
            receiveShadow
            geometry={finish.get(m) ?? m.geometry}
            scale={[1, scale, scale]}
            position={m.position}
            ref={
              m.name.startsWith('wheel')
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
            {key === 'enamel' && !fleet ? (
              <meshPhysicalMaterial
                vertexColors
                color={color}
                roughness={0.35}
                metalness={0.39}
                clearcoat={0.96}
                clearcoatRoughness={0.105}
              />
            ) : key === 'glass' && !fleet ? (
              <meshPhysicalMaterial
                color="#192f42"
                roughness={0.135}
                ior={1.55}
                clearcoat={0.8}
                clearcoatRoughness={0.105}
                transparent
                opacity={0.74}
                side={T.DoubleSide}
                depthWrite={false}
              />
            ) : finish.has(m) ? (
              <meshStandardMaterial
                vertexColors
                roughness={0.65}
                metalness={0.08}
              />
            ) : (
              <meshStandardMaterial
                color={tint}
                metalness={metalness}
                roughness={roughness}
                emissive={
                  lit
                    ? '#ffebc7'
                    : lights && key === 'lightRed'
                      ? '#d60900'
                      : '#000000'
                }
                emissiveIntensity={lit ? 4.1 : 0.55}
              />
            )}
          </mesh>
        )
      })}
      {!fleet && <VehicleFittings scooter={scooter} />}
      {!scooter && <Markings fleet={fleet} />}
    </group>
  )
}
