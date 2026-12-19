import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

import {brightwork, cabin, wheelTrim} from './Coachwork'

type VehicleProps = {
  scooter?: boolean
  color?: string
  lights?: boolean
  fleet?: boolean
  anonymous?: boolean
  travel?: RefObject<number>
  steer?: RefObject<number>
  lean?: RefObject<number>
}

const paint: Record<string, [string, number, number]> = {
  glass: ['#122231', 0.48, 0.14],
  alloy: ['#bfc8cf', 0.82, 0.3],
  steel: ['#687381', 0.62, 0.4],
  trim: ['#191b20', 0.1, 0.58],
  lightRed: ['#d71917', 0.4, 0.27],
  lightWhite: ['#eeeeeb', 0.45, 0.23],
  lightAmber: ['#ff7007', 0.27, 0.21],
  ivory: ['#fffcf4', 0.05, 0.3],
  interior: ['#402925', 0.01, 0.7],
  lamp: ['#fff8d6', 0.6, 0.19],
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
    if (node.name.startsWith('wheel') && node.position.x !== 0) part.translate(0,-.006,0)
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

// A tinted two-sided shell avoids an additional transmission render of the
// whole campus. Preserve reflected energy and deepen tint at grazing angles.
// Sub-pixel flecks break up broad enamel highlights only on the close approach.
const enamelFinish:T.Material['onBeforeCompile']=shader=>{
 shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
 #include <roughnessmap_fragment>
 float flake=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
 roughnessFactor+=(flake-.5)*.038*(1.-smoothstep(8.,14.,length(vViewPosition)));
 `)
}
const tintGlass: T.Material['onBeforeCompile'] = shader => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `float incidence = saturate( dot( normal, geometryViewDir ) );
    diffuseColor.a += 0.36 * pow( 1.0 - incidence, 3.0 );
    outgoingLight -= totalSpecular * (0.16 * incidence);
    #include <opaque_fragment>`
  )
}

function Trim({scooter}:{scooter:boolean}) {
  const exterior=useMemo(()=>brightwork(scooter),[scooter])
  const inside=useMemo(()=>scooter?null:cabin(),[scooter])
  useEffect(()=>()=>{exterior.dispose();inside?.dispose()},[exterior,inside])
  return <>
    <mesh geometry={exterior} receiveShadow>
      <meshStandardMaterial vertexColors metalness={.39} roughness={.37} />
    </mesh>
    {inside && <mesh geometry={inside} receiveShadow>
      <meshStandardMaterial vertexColors roughness={.8}/>
    </mesh>}
  </>
}

export default function Vehicle({
  scooter = false,
  color = '#ffa514',
  lights = true,
  fleet = false,
  anonymous = false,
  travel,
  steer,
  lean,
}: VehicleProps) {
  const { scene } = useGLTF(
    scooter ? '/models/scooter.glb' : '/models/compact.glb',
    false,
  )
  const wheels = useRef(new Set<T.Mesh>())
  const shell = useRef<T.Group>(null!)
  const headlight = useRef<T.MeshStandardMaterial>(null)
  const ignition = useRef(0)
  const parked = fleet && !travel
  const rim = useMemo(()=>fleet || scooter ? null : wheelTrim(),[fleet,scooter])
  useEffect(()=>()=>rim?.dispose(),[rim])
  const radius=scooter?.243:.304
  const pivot=scooter?0:radius
  useFrame((_,dt) => {
    if (!fleet && headlight.current) {
      ignition.current = Math.min(.65, ignition.current + dt)
      headlight.current.emissiveIntensity=lights? 4.7*T.MathUtils.smoothstep(ignition.current,.07,.65):0
    }
    if (!travel) return
    shell.current.rotation.z=lean?.current || 0
    for (const m of wheels.current) {
      m.rotation.set(
        travel.current / radius,
        m.position.z > 0 ? steer?.current || 0 : 0,
        0,
        'YXZ',
      )
    }
  })

  function part(m:T.Object3D) {
    if (!(m instanceof T.Mesh)) return null
    const key=m.name.split('_').pop()!
    if(parked && !['enamel','glass','lamp','lightWhite'].includes(key)) return null
    const wheel=m.name.startsWith('wheel')
    const [tint,metalness,roughness]=paint[key] || [color,.36,.27]
    const lamp=key==='lamp'|| (scooter && key==='lightWhite')
    const glass=key==='glass' && !fleet
    return <mesh
      key={m.name}
      name={m.name}
      castShadow={!glass}
      receiveShadow
      geometry={m.geometry}
      position={[m.position.x, m.position.y-(wheel && !scooter?.006:0),m.position.z]}
      ref={wheel?(node)=>{
        if(!node) return
        wheels.current.add(node)
        return ()=>{wheels.current.delete(node)}
      }:undefined}>
      {key==='enamel' && !fleet ? (
        <meshPhysicalMaterial onBeforeCompile={enamelFinish} color={color} roughness={.304} metalness={.33} clearcoat={.94} clearcoatRoughness={.106}/>
      ): glass ? (
        <meshPhysicalMaterial
          color="#173046"
          roughness={.16}
          ior={1.54}
          transparent opacity={.594}
          side={T.DoubleSide}
          depthWrite={false}
          onBeforeCompile={tintGlass}
        />
      ):(
        <meshStandardMaterial
          ref={lamp&&!fleet ? headlight : undefined}
          color={tint}
          metalness={metalness}
          roughness={wheel && key==='trim'?.78:roughness}
          emissive={lamp?'#ffebbb':key==='lightRed'?'#ca1303':'#000000'}
          emissiveIntensity={lamp?(lights && fleet ? 4.7 : 0):.49}
        />
      )}
      {wheel && key==='alloy' && rim && <mesh geometry={rim} rotation-y={m.position.x<0?Math.PI:0}>
        <meshStandardMaterial vertexColors metalness={.59} roughness={.38}/>
      </mesh>}
    </mesh>
  }
  return <>
    {parked && (
      <mesh castShadow receiveShadow geometry={park(scene)}>
        <meshStandardMaterial vertexColors roughness={.46} metalness={.2}/>
      </mesh>
    )}
    <group ref={shell} position-y={pivot}>
      <group position-y={-pivot}>
        {scene.children.map(m=>scooter || !m.name.startsWith('wheel') ? part(m):null)}
        {!fleet && <Trim scooter={scooter}/>}
        {!scooter && <Markings fleet={fleet || anonymous}/>}
      </group>
    </group>
    {!scooter && !parked && scene.children.map(m=>m.name.startsWith('wheel')?part(m):null)}
  </>
}
