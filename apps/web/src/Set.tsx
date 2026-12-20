import { useMemo, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { createAsphaltSet, createPlasterMaps, createSoftGlowTexture } from './Textures'

export const ink = '#1e2633',
  yellow = '#ffae27',
  cream = '#f6ecde',
  metal = '#6c7c8e',
  rubber = '#151a22'

type Part = [number, number, number, number, number, number, string, number?, number?, number?]

// Batch repeating scale-model parts into one draw per geometry class.
export class Kit {
  details: Part[] = []
  panes: Part[] = []
  boxes: Part[] = []
  rods: Part[] = []
  leaves: Part[] = []
  strips: Part[] = []
  cones: Part[] = []
  trunks: Part[] = []
  detail = (...p: Part) => this.details.push(p)
  pane = (...p: Part) => this.panes.push(p)
  box = (...p: Part) => this.boxes.push(p)
  rod = (x: number, y: number, z: number, r: number, h: number, c: string, yaw = 0, roll = 0, pitch = 0) =>
    this.rods.push([x, y, z, r, h, r, c, yaw, roll, pitch])
  light = (...p: Part) => this.strips.push(p)
  cone(x: number, z: number) {
    this.box(x, 0.028, z, 0.39, 0.056, 0.39, rubber, 0.14)
    for (let i = 0; i < 4; i++) {
      this.cones.push([
        x,
        0.12 + i * 0.128,
        z,
        0.142 - i * 0.029,
        0.132,
        0.142 - i * 0.029,
        i === 2 ? '#f4f0e8' : i === 0 ? '#e6470c' : '#ff5614',
      ])
    }
  }
  // Art-directed multi-tier stylized Pune tree (neem / rain tree / optional gulmohar accent)
  tree(x: number, z: number, h = 1, blossom = false) {
    // Root flare + slightly angled tapered trunk
    const leanX = Math.sin(x * 1.7 + z * 0.9) * 0.07
    const leanZ = Math.cos(x * 1.3 - z * 1.1) * 0.06
    this.trunks.push([x, 0.14 * h, z, 0.24 * h, 0.3 * h, 0.24 * h, '#5b3f2e', x, 0, 0])
    this.trunks.push([x, 1.38 * h, z, 0.155 * h, 2.55 * h, 0.155 * h, '#6d4c37', 0, leanX, leanZ])
    // 2 spreading primary branches
    for (let b = 0; b < 2; b++) {
      const a = x * 0.7 + z * 0.5 + b * 2.5
      this.trunks.push([
        x + Math.cos(a) * 0.34 * h,
        2.1 * h,
        z + Math.sin(a) * 0.34 * h,
        0.075 * h,
        1.05 * h,
        0.075 * h,
        '#624331',
        a,
        0.58,
        0,
      ])
    }
    const palette = blossom
      ? ['#d4522e', '#b83c24', '#e56f36', '#617a40', '#486239']
      : ['#6f8842', '#446542', '#527337', '#869c4c', '#3b573b']
    // Layered asymmetrical flattened crown puffs: cool deep undersides + sunlit bright tops
    const tiers: [number, number, number, number, number, number][] = [
      [0, 3.65, 0, 1.48, 0.88, 1.4],
      [-0.85, 2.85, 0.55, 1.05, 0.72, 0.98],
      [0.88, 2.95, 0.42, 1.02, 0.68, 0.95],
      [0.12, 2.75, -0.92, 1.08, 0.72, 0.98],
      [-0.58, 3.32, -0.52, 0.92, 0.65, 0.9],
      [0.62, 3.42, -0.25, 0.86, 0.62, 0.84],
      [0.18, 4.18, 0.12, 0.92, 0.58, 0.86],
      [-0.28, 2.52, 0.32, 0.88, 0.52, 0.82],
    ]
    tiers.forEach(([ox, oy, oz, sx, sy, sz], j) => {
      const rot = x * 0.73 + z * 0.51 + j * 1.1
      const c = Math.cos(rot),
        s = Math.sin(rot)
      const rx = ox * c - oz * s
      const rz = ox * s + oz * c
      // Upper crown clusters catch brighter sunlit olive/coral hues; lower sit cooler & deeper
      let col = palette[(Math.abs(Math.round(j + x * 0.5 + z * 0.3)) + (oy > 3.5 ? 3 : 1)) % palette.length]
      if (blossom && oy < 2.8) col = palette[4]
      if (!blossom && oy < 2.75) col = '#3b563a'
      if (!blossom && oy > 3.9) col = '#93a854'
      this.leaves.push([
        x + rx * h,
        oy * h,
        z + rz * h,
        sx * h,
        sy * h,
        sz * h,
        col,
        rot,
        Math.sin(j + x) * 0.14,
        Math.cos(j + z) * 0.1,
      ])
    })
  }
  lamp(x: number, z: number, angle = 0) {
    const s = Math.sin(angle),
      c = Math.cos(angle)
    this.rod(x, 2.02, z, 0.056, 4.04, ink)
    this.rod(x, 0.36, z, 0.126, 0.72, metal)
    this.rod(x, 0.07, z, 0.165, 0.14, ink)
    // Bracket collar + angled arm + sculpted cobra-head luminaire
    this.box(x + s * 0.38, 4.02, z + c * 0.38, 0.1, 0.08, 0.88, ink, angle)
    this.box(x + s * 0.84, 3.95, z + c * 0.84, 0.34, 0.12, 0.74, ink, angle)
    this.box(x + s * 0.84, 4.02, z + c * 0.84, 0.24, 0.04, 0.58, metal, angle)
    this.light(x + s * 0.84, 3.88, z + c * 0.84, 0.26, 0.036, 0.58, '#ffdf9a', angle)
  }
}

export function Parts({ kit: k, distant = false }: { kit: Kit; distant?: boolean }) {
  const wind = useMemo(() => ({ time: { value: 0 } }), [])
  const plaster = useMemo(() => createPlasterMaps(1), [])
  useEffect(() => () => plaster.dispose(), [plaster])

  const leafMaterial = useMemo(() => {
    const mat = new T.MeshStandardMaterial({ roughness: 0.86, metalness: 0.0 })
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = wind.time
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nuniform float uWindTime;`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           #ifdef USE_INSTANCING
             vec4 fgWp = instanceMatrix * vec4(transformed, 1.0);
             float fgSway = max(0.0, fgWp.y - 1.4) * 0.018;
             float fgPhase = fgWp.x * 0.38 + fgWp.z * 0.31;
             transformed.x += sin(uWindTime * 1.35 + fgPhase) * fgSway;
             transformed.z += cos(uWindTime * 1.1 + fgPhase * 0.8) * fgSway * 0.65;
           #endif`,
        )
    }
    mat.customProgramCacheKey = () => 'fg-foliage-wind-v1'
    return mat
  }, [wind])

  useFrame(({ clock }) => {
    wind.time.value = clock.elapsedTime
  })

  const objects = useMemo(
    () =>
      [k.boxes, k.rods, k.leaves, k.strips, k.cones, k.details, k.panes, k.trunks].map((parts, i) => {
        if (!parts.length) return null
        const geometry =
          i === 1
            ? new T.CylinderGeometry(1, 1, 1, 14)
            : i === 2
              ? new T.IcosahedronGeometry(1, 2)
              : i === 3 || i === 5 || i === 6
                ? new T.BoxGeometry()
                : i === 4
                  ? new T.CylinderGeometry(0.68, 1, 1, 18)
                  : i === 7
                    ? new T.CylinderGeometry(0.72, 1, 1, 10)
                    : new RoundedBoxGeometry(1, 1, 1, 1, 0.028)

        let material: T.Material
        if (i === 3) {
          material = new T.MeshBasicMaterial({ color: new T.Color(2.4, 1.95, 1.4), toneMapped: false })
        } else if (i === 2) {
          material = leafMaterial
        } else if (i === 6) {
          material = new T.MeshPhysicalMaterial({
            roughness: 0.12,
            metalness: 0.58,
            clearcoat: 0.85,
            clearcoatRoughness: 0.08,
            envMapIntensity: 1.3,
          })
        } else if (i === 0 || i === 5) {
          material = new T.MeshStandardMaterial({
            map: plaster.map,
            normalMap: plaster.normalMap,
            normalScale: new T.Vector2(0.16, 0.16),
            roughnessMap: plaster.roughnessMap,
            roughness: 0.72,
            metalness: i === 0 ? 0.08 : 0.06,
          })
        } else if (i === 7) {
          material = new T.MeshStandardMaterial({ roughness: 0.9, metalness: 0.0 })
        } else {
          material = new T.MeshStandardMaterial({ roughness: i === 4 ? 0.42 : 0.52, metalness: i === 1 ? 0.24 : 0.05 })
        }

        const mesh = new T.InstancedMesh(geometry, material, parts.length)
        const dummy = new T.Object3D()
        parts.forEach(([x, y, z, a, b, c, tint, yaw = 0, roll = 0, pitch = 0], n) => {
          dummy.position.set(x, y, z)
          dummy.scale.set(a, b, c)
          dummy.rotation.set(pitch, yaw, roll)
          dummy.updateMatrix()
          mesh.setMatrixAt(n, dummy.matrix)
          mesh.setColorAt(n, new T.Color(tint))
        })
        mesh.castShadow = i !== 3 && i !== 6 && !distant
        mesh.receiveShadow = i !== 3
        return mesh
      }),
    [k, leafMaterial, plaster],
  )

  useEffect(
    () => () => {
      objects.forEach((m) => {
        if (!m) return
        m.geometry.dispose()
        if (m.material !== leafMaterial) (m.material as T.Material).dispose()
        m.dispose()
      })
    },
    [objects, leafMaterial],
  )
  useEffect(() => () => leafMaterial.dispose(), [leafMaterial])

  return <>{objects.map((m, i) => (m ? <primitive key={i} object={m} /> : null))}</>
}

export function Sign({
  text,
  x,
  y,
  z,
  w,
  h,
  bg = ink,
  fg = cream,
  angle = 0,
  emissive = false,
  solidBack = false,
}: {
  text: string
  x: number
  y: number
  z: number
  w: number
  h: number
  bg?: string
  fg?: string
  angle?: number
  emissive?: boolean
  solidBack?: boolean
}) {
  const map = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = Math.min(1024, Math.max(256, Math.round((200 * w) / h)))
    c.height = 200
    const ctx = c.getContext('2d')!
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, c.width, 200)
    // Subtle crisp inner pinstripe border for signage craftsmanship
    ctx.strokeStyle = fg === ink ? 'rgba(20,25,35,0.22)' : 'rgba(255,238,204,0.16)'
    ctx.lineWidth = 4
    ctx.strokeRect(8, 8, c.width - 16, 184)
    ctx.fillStyle = fg
    ctx.font = '900 132px "Bricolage Grotesque", "Inter Tight", Arial'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, c.width / 2, 106, c.width * 0.88)
    const t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    t.anisotropy = 4
    return t
  }, [text, bg, fg, w, h])
  useEffect(() => () => map.dispose(), [map])
  return (
    <group position={[x, y, z]} rotation-y={angle}>
      <mesh>
        <planeGeometry args={[w, h]} />
        {emissive ? (
          <meshStandardMaterial
            map={map}
            emissiveMap={map}
            emissive="#ffdca0"
            emissiveIntensity={0.45}
            roughness={0.38}
          />
        ) : (
          <meshBasicMaterial map={map} toneMapped={false} />
        )}
      </mesh>
      {solidBack && (
        <mesh position-z={-0.028} castShadow receiveShadow>
          <boxGeometry args={[w + 0.05, h + 0.05, 0.048]} />
          <meshStandardMaterial color="#2a323e" roughness={0.55} metalness={0.35} />
        </mesh>
      )}
    </group>
  )
}

// Shared cached radial textures so dozens of contact shadows cost 1 texture allocation.
let softShadowTex: T.CanvasTexture | null = null
let softGlowTex: T.CanvasTexture | null = null
function getSoftTexture(glow: boolean) {
  if (glow) {
    if (!softGlowTex) softGlowTex = createSoftGlowTexture()
    return softGlowTex
  }
  if (!softShadowTex) {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const ctx = c.getContext('2d')!
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.45, 'rgba(255,255,255,0.88)')
    g.addColorStop(0.78, 'rgba(255,255,255,0.34)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
    softShadowTex = new T.CanvasTexture(c)
  }
  return softShadowTex
}

export function Soft({
  x = 0,
  y = 0.015,
  z = 0,
  w = 3,
  d = 5,
  opacity = 0.9,
  tint = '#000000',
  glow = false,
}: {
  x?: number
  y?: number
  z?: number
  w?: number
  d?: number
  opacity?: number
  tint?: string
  glow?: boolean
}) {
  const map = useMemo(() => getSoftTexture(glow), [glow])
  return (
    <group position={[x, y, z]}>
      <mesh rotation-x={glow && w === d ? 0 : -Math.PI / 2}>
        <planeGeometry args={[w, d]} />
        <meshBasicMaterial
          transparent
          map={map}
          color={tint}
          opacity={opacity}
          depthWrite={false}
          toneMapped={false}
          blending={glow ? T.AdditiveBlending : T.NormalBlending}
        />
      </mesh>
    </group>
  )
}

export function Tarmac({
  w = 130,
  d = 120,
  z = 8,
  garage = false,
}: {
  w?: number
  d?: number
  z?: number
  garage?: boolean
}) {
  const pbr = useMemo(() => createAsphaltSet(w / 5.5, d / 5.5, garage), [w, d, garage])
  useEffect(() => () => pbr.dispose(), [pbr])
  return (
    <mesh rotation-x={-Math.PI / 2} position-z={z} receiveShadow>
      <planeGeometry args={[w, d]} />
      <meshStandardMaterial
        map={pbr.map}
        roughnessMap={pbr.roughnessMap}
        normalMap={pbr.normalMap}
        normalScale={new T.Vector2(garage ? 0.35 : 0.65, garage ? 0.35 : 0.65)}
        roughness={garage ? 0.72 : 0.98}
        metalness={garage ? 0.14 : 0.04}
      />
    </mesh>
  )
}

// Hero FirstGear Workshop & Garage Bay 06 / 07 / 08 — deeply set-dressed interior + crisp exterior trim
export function workshop(k: Kit) {
  const b = k.box
  // Main shell walls, floor plinth & concrete apron
  b(0, 2, -8, 16, 4, 0.34, ink)
  b(0, 0.015, -5.05, 15.8, 0.03, 5.8, '#282f38') // Interior workshop concrete floor slab
  b(0, 4.18, -5, 16.4, 0.3, 6.4, '#596778')
  b(0, 4.42, -5, 16.6, 0.18, 6.6, '#394352') // Roof coping rim
  b(0, 3.76, -2.1, 16, 0.82, 0.48, ink)
  // Vertical decorative fascia ribs across the canopy header
  for (let i = -34; i <= 34; i++) b(i * 0.23, 3.79, -1.84, 0.055, 0.78, 0.11, '#3d4958')
  // Rainwater downpipes on both outer garage corners
  for (const dx of [-7.82, 7.82]) {
    k.rod(dx, 2.05, -1.92, 0.06, 4.1, metal)
    for (const cy of [0.8, 2.0, 3.2]) b(dx, cy, -1.92, 0.17, 0.08, 0.17, ink)
  }
  // Electrical conduit run along interior facade above Bay 06-08
  b(0, 3.56, -1.81, 15.2, 0.05, 0.05, metal)
  // Security dome camera beside Bay 07 doorway
  b(2.2, 3.24, -1.78, 0.16, 0.12, 0.16, ink)
  k.rod(2.2, 3.16, -1.72, 0.075, 0.08, '#0f1318')

  // Pillars, steel shutter guides, hazard bumpers & warm sconce fixtures
  for (const x of [-7.6, -2.55, 2.55, 7.6]) {
    b(x, 1.95, -5, 0.44, 3.9, 6, ink)
    b(x, 1.7, -1.9, 0.46, 3.4, 0.2, metal)
    // Bollard-style corner bumper with clean yellow + charcoal chevrons
    b(x, 0.65, -1.77, 0.47, 1.3, 0.13, yellow)
    for (let n = 0; n < 4; n++) b(x, 0.19 + n * 0.29, -1.7, 0.48, 0.14, 0.032, ink, 0, -0.32)
    // Wall sconce housing + warm glowing glass diffuser
    b(x, 2.8, -1.74, 0.3, 0.4, 0.24, ink)
    b(x, 3.01, -1.72, 0.33, 0.04, 0.27, metal)
    k.light(x, 2.77, -1.603, 0.22, 0.27, 0.05, '#ffd894')
  }

  // Three bays: 06 (closed), 07 (hero open rolling door), 08 (closed)
  for (let i = -1; i <= 1; i++) {
    const x = i * 5.08
    // Coiled shutter drum housing above lintel
    b(x, 3.35, -1.96, 4.78, 0.42, 0.62, rubber)
    b(x, 3.35, -1.64, 4.78, 0.07, 0.06, metal)
    k.light(x, 3.16, -1.66, 3.95, 0.045, 0.07, '#ffd088')
    // Side vertical guide tracks inside each bay jamb
    for (const sx of [-2.35, 2.35]) b(x + sx, 1.65, -2.2, 0.12, 3.25, 0.2, '#35404d')
    if (i !== 0) {
      for (let j = 0; j < 23; j++) {
        b(x, 0.08 + j * 0.144, -2.27, 4.69, 0.136, 0.11, j === 0 ? yellow : j === 6 ? '#c9881d' : j % 2 ? '#444e5c' : '#4e5968')
      }
      // Small shutter pull handle
      b(x, 0.46, -2.19, 0.42, 0.05, 0.06, metal)
    }
    // Overhead interior caged strip lamps (double row for warm layered light!)
    for (let j = 0; j < 3; j++) {
      b(x, 3.97, -3.1 - 1.75 * j, 3.9, 0.05, 0.22, ink)
      k.light(x, 3.93, -3.1 - 1.75 * j, 3.72, 0.036, 0.13, '#ffe4b0')
    }
  }

  // ---- Deep Hero Bay 07 Interior Storytelling (visible directly behind the car in Scene 01!) ----
  // Steel workbench against back wall with under-drawers + rubber mat + vice
  b(0, 0.46, -7.42, 4.8, 0.88, 0.72, '#343e4c')
  b(0, 0.93, -7.42, 4.94, 0.08, 0.78, '#7b8794') // Brushed steel worktop
  for (let d = -2; d <= 2; d++) {
    b(d * 0.88, 0.46, -7.04, 0.78, 0.68, 0.04, '#b83c24')
    b(d * 0.88, 0.64, -7.01, 0.36, 0.04, 0.04, metal)
  }
  // Wall pegboard & horizontal tool rack strip above workbench
  b(0, 1.85, -7.78, 4.75, 0.92, 0.05, '#2b3440')
  b(0, 1.44, -7.74, 4.75, 0.08, 0.06, yellow)
  for (let t = -4; t <= 4; t++) {
    b(t * 0.44, 1.84, -7.73, 0.08, 0.28 + (Math.abs(t) % 3) * 0.08, 0.04, metal)
  }
  // Hanging backlit schematic lightboxes (warm amber service charts)
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 2; i++) {
      k.light(j * 0.96 - 1.48, 2.58 + i * 0.46, -7.75, 0.84, 0.38, 0.02, i === 0 ? '#f7aa5a' : '#ffd59a')
    }
  }
  // Two-post hydraulic lift columns flanking Bay 07 interior walls
  for (const sx of [-2.06, 2.06]) {
    b(sx, 1.75, -5.25, 0.26, 3.45, 0.28, '#2d5b7c')
    b(sx, 0.14, -5.25, 0.48, 0.18, 0.56, ink)
    b(sx + (sx > 0 ? -0.22 : 0.22), 0.72, -5.25, 0.26, 0.12, 0.68, yellow)
  }
  // Left & right side-bay props: rolling red tool cabinet, spray cans, stacked tyres, oil drums
  for (const x of [-1.85, 1.85]) {
    b(x, 0.6, -3.76, 0.74, 1.13, 1.04, '#ab331a')
    b(x, 1.19, -3.76, 0.81, 0.09, 1.1, ink)
    for (let i = 0; i < 5; i++) b(x, 0.27 + i * 0.18, -3.225, 0.59, 0.04, 0.025, metal)
    for (let i = 0; i < 3; i++) k.rod(x + 0.16 * i - 0.22, 1.38, -3.76, 0.07, 0.29, [yellow, cream, '#d43c19'][i])
    // Stacked rubber tyres against inner corner
    for (let j = 0; j < 4; j++) k.rod(x, 0.122 + j * 0.25, -5.2, 0.36, 0.235, rubber)
    // Crisp painted bay floor guide rails
    b(x, 0.012, -1.65, 0.09, 0.014, 5.1, '#eed5a0')
  }
  // Motor oil drums & wheel chocks tucked beside inner pillar
  for (const [dx, dz, col] of [
    [-2.08, -6.35, '#2b5876'],
    [-1.42, -6.48, '#c74c24'],
  ] as const) {
    k.rod(dx, 0.48, dz, 0.29, 0.96, col)
    k.rod(dx, 0.32, dz, 0.3, 0.04, ink)
    k.rod(dx, 0.65, dz, 0.3, 0.04, ink)
  }
  // Diagnostic rolling cart with cool cyan monitor glow (cinematic warm-vs-cool contrast!)
  b(1.42, 0.52, -6.0, 0.58, 0.96, 0.46, ink)
  b(1.42, 1.24, -6.08, 0.54, 0.36, 0.05, ink)
  k.detail(1.42, 1.24, -6.04, 0.46, 0.28, 0.02, '#4cc9f0')
  // Coiled yellow air hose on pillar
  for (let i = 0; i < 3; i++) k.rod(2.31, 1.55 - i * 0.09, -2.55, 0.14, 0.04, yellow, 0, Math.PI / 2)

  // Exterior kerb blocks, recessed flush storm drain grate, cones & training bollards
  for (let i = 0; i < 28; i++) b(3.1 + i * 0.36, 0.07, -1, 0.35, 0.14, 0.44, i % 2 ? rubber : cream)
  // Flush integrated steel storm drain grate channel in the threshold (replaces floating dominoes!)
  k.detail(0, 0.004, -1.44, 4.35, 0.008, 0.38, '#13171d')
  for (let i = 0; i < 22; i++) k.detail(-2.05 + i * 0.195, 0.009, -1.44, 0.085, 0.008, 0.34, '#56606d')
  for (let i = 0; i < 3; i++) k.cone(-2.34 + i * 0.04, 0.45 + i * 0.61)
  k.cone(2.72, -0.58)
  k.cone(3.16, -0.36)
  for (let i = 0; i < 3; i++) {
    k.rod(3.7, 0.11 + 0.228 * i, -0.31, 0.35, 0.222, rubber)
    k.rod(3.7, 0.113 + 0.228 * i, -0.31, 0.36, 0.04, ink)
  }
  for (let n = 0; n < 8; n++) {
    b(3.8 + n * 0.76, 0.4, -0.85, 0.095, 0.79, 0.095, yellow)
    b(3.8 + n * 0.76, 0.66, -0.85, 0.105, 0.08, 0.105, ink)
  }
}
