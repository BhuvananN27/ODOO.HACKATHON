import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { Kit, Parts, Sign, Soft, ink, yellow, cream, metal, rubber } from './Set'
import Vehicle from './Vehicle'
import { forecourts, roadFinish } from './Street'
import { createSolarPanelTexture, createStencilTexture } from './Textures'

const grass = '#6f824b',
  pave = '#9b9389'
// Shifted 04 sign slightly outward so it never clips across the bottom-right of Scene 03 (.485)
const stops: [number, number, string, number][] = [
  [-4.8, 3, '01  ENQUIRY', 1.35],
  [-4.8, 11, '02  ENROLLED', 1.22],
  [4, 20.7, '03  LEARNER', Math.PI],
  [14.2, 20.9, '04  30 DAYS', Math.PI],
  [27.85, 8.6, '05  TEST', -1.45],
  [26.1, -7.4, '06  LICENCE', -0.94],
]

const signals: [number, number, number][] = [
  [-4.58, 15, 2.3],
  [27.79, 14.7, -1.9],
]

// Relocated [18.2, 10.78] lamp to [18.2, 2.0] so camera ray at p=0.56 & p=0.81 stays 100% clear!
const lampPositions: [number, number][] = [
  [4.6, 1.27],
  [18.2, 2.05],
  [-4.3, 21.41],
  [2.1, 21.41],
  [21, 21.41],
  [25.7, 21.41],
  [28.91, 6.5],
]

function campus() {
  const k = new Kit(),
    b = k.box,
    detail = k.detail
  function building(x: number, z: number, w: number, d: number, floors: number, paint: string, trim: string, front = true) {
    const h = 3 * floors,
      near = front || x === -12
    b(x, h * 0.5, z, w, h, d, paint)
    for (let f = 0; f < floors; f++) {
      const base = f * 3
      b(x, base + 2.86, z, w + 0.48, 0.26, d + 0.48, trim)
      for (const v of [-1, 1]) {
        for (let n = 0; n < Math.floor(w / 2); n++) {
          const cx = x - w / 2 + 1 + n * 2
          if (front && v === 1 && Math.abs(cx - x) < (f === 0 ? 1.5 : 4)) continue
          detail(cx, base + 1.52, z + (v * d) / 2, 1.54, 1.65, 0.18, ink)
          const lit = (n + f * 2 + Math.round(Math.abs(x))) % 7 === 0
          const pane = lit ? k.light : k.pane
          pane(cx, base + 1.53, z + v * (d / 2 + 0.12), 1.38, 1.5, 0.05, lit ? '#b87f47' : (n + f) % 3 ? '#5c8ca3' : '#436578')
          if (near) {
            detail(cx, base + 0.68, z + v * (d / 2 + 0.21), 1.59, 0.092, 0.33, cream)
            for (let j = 0; j < 3; j++) detail(cx, base + 2.17 - j * 0.092, z + v * (d / 2 + 0.18), 1.44, 0.054, 0.05, '#a18a70')
          }
          detail(cx, base + 1.53, z + v * (d / 2 + 0.16), 0.06, 1.5, 0.06, metal)
          detail(cx, base + 2.36, z + v * (d / 2 + 0.22), 1.69, 0.1, 0.54, trim)
        }
      }
      for (const v of [-1, 1]) {
        for (let n = 0; n < Math.floor(d / 2); n++) {
          const cz = z - d / 2 + 1 + n * 2
          if (x === -12 && v === 1 && Math.abs(cz - z) < 2) continue
          detail(x + (v * w) / 2, base + 1.55, cz, 0.17, 1.56, 1.41, ink)
          const lit = (n * 3 + f + Math.round(z)) % 6 === 0
          const pane = lit ? k.light : k.pane
          pane(x + v * (w / 2 + 0.13), base + 1.52, cz, 0.12, 1.38, 1.26, lit ? '#ac794b' : '#4e7186')
          detail(x + v * (w / 2 + 0.21), base + 1.58, cz, 0.05, 1.46, 0.057, metal)
          detail(x + v * (w / 2 + 0.21), base + 1.96, cz, 0.05, 0.054, 1.36, metal)
          detail(x + v * (w / 2 + 0.22), base + 2.35, cz, 0.71, 0.12, 1.66, trim)
        }
      }
    }
    // Roof terrace deck + parapet walls
    detail(x, h + 0.16, z, w, 0.24, d, '#8e8a82')
    for (const s of [-1, 1]) {
      detail(x, h + 0.42, z + s * (d / 2 - 0.06), w, 0.36, 0.16, paint)
      detail(x + s * (w / 2 - 0.06), h + 0.42, z, 0.16, 0.36, d, paint)
      detail(x, h + 0.61, z + s * (d / 2 - 0.06), w + 0.08, 0.06, 0.22, cream)
      detail(x + s * (w / 2 - 0.06), h + 0.61, z, 0.22, 0.06, d + 0.08, cream)
    }
    // Offset stairwell mumty + varied Pune overhead water tank (charcoal / civic blue / cream)
    const seed = Math.abs(Math.round(x * 3 + z * 5))
    const tankColor = seed % 3 === 0 ? '#1b2028' : seed % 3 === 1 ? '#29577d' : '#ded6c8'
    b(x + w * 0.25, h + 0.68, z - 1, w * 0.28, 1.12, d * 0.48, paint)
    detail(x + w * 0.25, h + 1.26, z - 1, w * 0.31, 0.08, d * 0.51, trim)
    for (let i = 0; i < 4; i++) k.rod(x + w * 0.25, h + 1.42 + i * 0.3, z - 1, 0.85, 0.065, ink)
    detail(x + w * 0.25 + 0.9, h + 1.78, z - 1, 0.08, 1.42, 0.08, cream)
    detail(x + w * 0.25 + 0.74, h + 2.44, z - 1, 0.38, 0.075, 0.085, cream)
    k.rod(x + w * 0.25, h + 1.88, z - 1, 0.82, 1.32, tankColor)
    k.rod(x + w * 0.25, h + 2.55, z - 1, 0.88, 0.11, metal)

    // Authentic Pune rooftop solar water heaters & dish antennas on neighborhood roofs
    if (!near && seed % 2 === 0) {
      const sx = x - w * 0.2,
        sz = z + 0.5
      // Horizontal cylindrical tank + angled glass vacuum collector panel
      k.rod(sx, h + 1.05, sz - 0.55, 0.28, 1.65, '#cfd6de', 0, Math.PI / 2)
      b(sx, h + 0.64, sz, 1.55, 0.08, 1.18, '#233b56', 0, 0, -0.34)
      b(sx - 0.62, h + 0.65, sz - 0.55, 0.06, 0.8, 0.06, metal)
      b(sx + 0.62, h + 0.65, sz - 0.55, 0.06, 0.8, 0.06, metal)
    }
    if (!near && seed % 3 === 1) {
      const dx = x - w * 0.24,
        dz = z - d * 0.2
      k.rod(dx, h + 0.56, dz, 0.045, 0.78, metal)
      k.rod(dx, h + 0.94, dz, 0.42, 0.06, '#ece9e2', 0.4, 0.65)
    }

    if (front) {
      b(x, 1.21, z + d / 2 + 0.22, 2.85, 2.52, 0.24, ink)
      k.pane(x, 1.25, z + d / 2 + 0.37, 2.42, 2.17, 0.08, '#4a6e82')
      b(x, 1.22, z + d / 2 + 0.46, 0.12, 2.36, 0.1, cream)
      b(x, 2.58, z + d / 2 + 0.98, 4.89, 0.26, 2.28, trim)
    }
  }

  // FirstGear Academy & RTO Pune flanking the training loop
  building(-12, 7, 9, 9, 2, '#d9cdae', yellow, false)
  b(-7.16, 3, 7, 1.03, 6.6, 3.4, ink)
  b(-6.9, 2.73, 7, 2.17, 0.24, 4.4, yellow)
  k.pane(-6.58, 1.33, 7, 0.23, 2.63, 2.53, '#4c6d7e')
  building(16, -13.4, 12, 6, 2, '#dfc6a4', '#aa543b')
  b(16, 4.4, -10.03, 8.3, 1.65, 0.58, ink)

  // Surrounding Pune residential blocks
  for (let i = 0; i < 5; i++) {
    building(-23, -14 + i * 10, 8, 7, 2 + (i % 3), ['#c68553', '#bbb296', '#c79587'][i % 3], cream, false)
    building(35, -14 + i * 11, 9, 8, 2 + ((i + 1) % 3), ['#c39c71', '#d1a797', '#d8c58d'][i % 3], cream, false)
    building(-14 + i * 10, -27, 8, 7, 3 + (i % 4), i % 2 ? '#c39472' : '#d6b8a0', cream, false)
  }

  // Concrete pavements, grass verges & central parking island
  detail(-13, 0.077, 5, 16, 0.154, 32, pave)
  detail(-13, 0.176, 7, 14, 0.12, 14, grass)
  detail(33, 0.08, 6, 11, 0.16, 43, grass)
  detail(5, 0.078, -18, 50, 0.156, 19, pave)
  detail(11, 0.074, 25, 50, 0.148, 9, grass)
  detail(11.45, 0.08, 6, 15, 0.16, 11, pave)
  detail(11.42, 0.177, 6, 14.08, 0.042, 10.2, '#75797d')

  // Painted black-and-cream Pune kerbs
  for (let i = 0; i < 32; i++) {
    const c = i % 2 ? cream : ink
    b(-4.94, 0.125, -0.65 + i * 0.64, 0.29, 0.25, 0.62, c)
    b(27.44, 0.12, -5 + i * 0.83, 0.29, 0.24, 0.81, c)
    b(-2 + i * 0.94, 0.12, 20.48, 0.92, 0.24, 0.29, c)
    b(4.12 + i * 0.46, 0.166, 11.48, 0.45, 0.18, 0.23, c)
    b(4.12 + i * 0.46, 0.166, 0.66, 0.45, 0.18, 0.23, c)
    b(4, 0.14, 0.76 + i * 0.331, 0.22, 0.23, 0.321, c)
    b(18.86, 0.14, 0.76 + i * 0.331, 0.22, 0.23, 0.321, c)
  }

  // Centre dashes, parking bay lines & training cones
  for (let i = 0; i < 6; i++) {
    if (i < 4) detail(-1.46, 0.011, 3.48 + i * 1.84, 0.106, 0.012, 1.01, cream)
    if (i < 4) detail(5 + i * 2.52, 0.012, 17.74, 1.24, 0.012, 0.11, cream)
    if (i < 5) detail(24.56, 0.012, 11 - i * 2.43, 0.11, 0.012, 1.21, cream)
    b(4.87 + i * 2.55, 0.212, 3.49, 0.112, 0.018, 4.65, cream)
    k.cone(5.2 + i * 2.37, 10.35)
  }
  for (let i = 0; i < 10; i++) {
    b(-4.1 + i * 0.75, 0.012, 11.53, 0.42, 0.012, 1.75, cream)
    b(15.3, 0.012, 12.46 + i * 0.75, 1.76, 0.014, 0.41, cream)
    b(19.91 + i * 0.74, 0.012, -0.8, 0.42, 0.013, 1.64, cream)
  }

  roadFinish(k)
  forecourts(k)

  // Central roundabout planter ring + signature hero canopy tree
  k.rod(11.25, 0.22, 8.15, 2.32, 0.23, cream)
  k.rod(11.25, 0.38, 8.15, 2.05, 0.21, grass)
  k.tree(11.25, 8.15, 0.84)
  for (let i = 0; i < 18; i++) {
    const a = (i * Math.PI) / 9
    b(11.25 + 2.65 * Math.cos(a), 0.217, 8.15 + 2.65 * Math.sin(a), 0.1, 0.02, 0.59, cream, -a)
  }

  // Surrounding trees with subtle Pune Gulmohar flowering accents on perimeter corners
  for (let i = 0; i < 8; i++) {
    for (const [x, z] of [
      [-17, i * 4 - 8],
      [29, i * 4 - 11],
      [-10 + i * 5, 24],
      [-14 + i * 3.2, -10.6],
      [3 + i * 3, -20],
    ]) {
      const blossom = (i === 1 && z > 20) || (i === 6 && x > 25) || (i === 2 && z < -18)
      k.tree(x, z, 0.76 + 0.24 * Math.cos(x + z), blossom)
    }
  }
  for (const z of [1, 4, 10, 14, 17]) k.tree(-6.04, z, 0.76, z === 14)
  for (const x of [8.8, 23.4, 25.6, 27.6]) k.tree(x, -10.8, 0.69, x === 25.6)
  for (const [tx, tz] of [[25.5, -14.8], [28.4, -13.6]]) k.tree(tx, tz, 0.85, false)

  for (const [x, z] of lampPositions) k.lamp(x, z)

  for (const [x, z, , a] of stops) {
    k.rod(x, 1.21, z, 0.058, 2.42, metal)
    k.rod(x, 0.42, z, 0.108, 0.77, ink)
    k.rod(x, 0.74, z, 0.116, 0.11, yellow)
    b(x + 0.125 * Math.sin(a), 2.37, z + 0.125 * Math.cos(a), 2.56, 0.62, 0.115, ink, a)
  }

  for (const [x, z, a] of signals) {
    k.rod(x, 1.82, z, 0.073, 3.64, metal)
    k.rod(x, 0.46, z, 0.135, 0.92, rubber)
    b(x, 3, z, 0.52, 1.44, 0.34, rubber, a)
    // Top amber cap & side visors
    for (let i = 0; i < 3; i++) b(x + Math.sin(a) * 0.248, 3.63 - i * 0.43, z + Math.cos(a) * 0.248, 0.46, 0.054, 0.36, ink, a)
    // Subtle junction controller box at foot of mast
    b(x - Math.cos(a) * 0.34, 0.54, z + Math.sin(a) * 0.34, 0.32, 0.68, 0.24, '#5a6572', a)
  }

  // Solar rack frame struts under angled academy solar panels (panels rendered separately with PV texture)
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 5; i++) {
      b(-14.7 + j * 1.64, 6.26, 4 + i * 1.59, 0.14, 0.22, 1.0, metal)
    }
  }
  return k
}

function StreetDetails() {
  const solarTex = useMemo(() => createSolarPanelTexture(), [])
  const arrowStraight = useMemo(() => createStencilTexture('arrow-straight'), [])
  const arrowRight = useMemo(() => createStencilTexture('arrow-right'), [])
  const slowL = useMemo(() => createStencilTexture('slow-l', 'L'), [])
  const oil = useMemo(() => createStencilTexture('oil'), [])
  const poster = useMemo(() => createStencilTexture('poster'), [])
  const rtoNotice = useMemo(() => createStencilTexture('rto-notice'), [])
  const bayLabels = useMemo(() => [0, 1, 2, 3, 4].map((i) => createStencilTexture('bay', 'P' + (i + 1))), [])
  const speedBump = useMemo(() => createStencilTexture('speed-bump'), [])
  const hazardTape = useMemo(() => createStencilTexture('hazard'), [])

  useEffect(() => {
    return () => {
      solarTex.dispose()
      arrowStraight.dispose()
      arrowRight.dispose()
      slowL.dispose()
      oil.dispose()
      poster.dispose()
      rtoNotice.dispose()
      bayLabels.forEach((t) => t.dispose())
      speedBump.dispose()
      hazardTape.dispose()
    }
  }, [solarTex, arrowStraight, arrowRight, slowL, oil, poster, rtoNotice, bayLabels, speedBump, hazardTape])

  return (
    <group>
      {/* Angled monocrystalline solar panel array on FirstGear Academy roof */}
      {[0, 1, 2].map((j) =>
        [0, 1, 2, 3, 4].map((i) => (
          <mesh key={`pv-${j}-${i}`} position={[-14.7 + j * 1.64, 6.48, 4 + i * 1.59]} rotation-z={-0.28} castShadow>
            <boxGeometry args={[1.52, 0.06, 1.44]} />
            <meshPhysicalMaterial
              map={solarTex}
              roughness={0.18}
              metalness={0.45}
              clearcoat={0.92}
              clearcoatRoughness={0.08}
            />
          </mesh>
        )),
      )}

      {/* Painted lane arrows & learner L zone stencil on tarmac */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.018, 6.2]}>
        <planeGeometry args={[1.65, 2.3]} />
        <meshBasicMaterial map={arrowStraight} transparent opacity={0.82} depthWrite={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} rotation-z={-Math.PI / 2} position={[9.2, 0.018, 16.0]}>
        <planeGeometry args={[1.65, 2.3]} />
        <meshBasicMaterial map={arrowStraight} transparent opacity={0.82} depthWrite={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} rotation-z={0} position={[22.8, 0.018, 6.0]}>
        <planeGeometry args={[1.65, 2.3]} />
        <meshBasicMaterial map={arrowStraight} transparent opacity={0.78} depthWrite={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} rotation-z={-0.4} position={[1.4, 0.018, 14.3]}>
        <planeGeometry args={[1.8, 2.4]} />
        <meshBasicMaterial map={arrowRight} transparent opacity={0.78} depthWrite={false} />
      </mesh>
      {/* Painted 'L' zone stencil inside workshop approach */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.018, 2.1]}>
        <planeGeometry args={[1.9, 1.9]} />
        <meshBasicMaterial map={slowL} transparent opacity={0.72} depthWrite={false} />
      </mesh>

      {/* Authentic Pune amber/black striped speed breaker cleanly ahead of the pedestrian crossing */}
      <mesh position={[-0.6, 0.025, 7.6]} rotation-y={0}>
        <boxGeometry args={[7.4, 0.052, 0.62]} />
        <meshStandardMaterial map={speedBump} roughness={0.62} />
      </mesh>

      {/* Subtle oil wear patches inside workshop & parking bays */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.032, -4.4]}>
        <planeGeometry args={[2.2, 2.8]} />
        <meshBasicMaterial map={oil} transparent opacity={0.5} depthWrite={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[6.15, 0.215, 4.1]}>
        <planeGeometry args={[1.3, 1.6]} />
        <meshBasicMaterial map={oil} transparent opacity={0.34} depthWrite={false} />
      </mesh>

      {/* Crisp parking bay numbers P1-P5 inside the central island */}
      {bayLabels.map((tex, i) => (
        <mesh key={i} rotation-x={-Math.PI / 2} position={[6.15 + i * 2.55, 0.218, 5.42]}>
          <planeGeometry args={[0.92, 0.92]} />
          <meshBasicMaterial map={tex} transparent opacity={0.85} depthWrite={false} />
        </mesh>
      ))}

      {/* Back-wall road-signs training poster visible right inside open Bay 07 */}
      <mesh position={[0, 1.68, -7.73]}>
        <planeGeometry args={[1.65, 1.24]} />
        <meshStandardMaterial map={poster} roughness={0.5} emissive="#fff0d4" emissiveMap={poster} emissiveIntensity={0.08} />
      </mesh>

      {/* Hazard threshold warning tape flush on garage Bay 07 apron */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.031, -2.26]}>
        <planeGeometry args={[4.68, 0.22]} />
        <meshStandardMaterial map={hazardTape} roughness={0.55} />
      </mesh>

      {/* RTO noticeboard beside steps */}
      <mesh position={[12.8, 1.62, -10.22]}>
        <planeGeometry args={[1.85, 1.38]} />
        <meshStandardMaterial map={rtoNotice} roughness={0.45} />
      </mesh>
      <mesh position={[12.8, 1.62, -10.26]}>
        <boxGeometry args={[1.95, 1.48, 0.06]} />
        <meshStandardMaterial color="#3c2f24" roughness={0.6} />
      </mesh>
    </group>
  )
}

function Traffic() {
  const car = useRef<T.Group>(null!),
    bike = useRef<T.Group>(null!),
    carDist = useRef(0),
    bikeDist = useRef(0),
    light = useRef<T.InstancedMesh>(null!),
    lampsGlow = useRef<T.InstancedMesh>(null!)
  const color = useMemo(() => new T.Color(), [])
  const active = useRef(-1)
  const dummy = useMemo(() => new T.Object3D(), [])

  useEffect(() => {
    lampPositions.forEach(([x, z], i) => {
      dummy.position.set(x, 0.03, z + 0.86)
      dummy.rotation.set(-Math.PI / 2, 0, 0)
      dummy.scale.setScalar(1)
      dummy.updateMatrix()
      lampsGlow.current.setMatrixAt(i, dummy.matrix)
    })
    lampsGlow.current.instanceMatrix.needsUpdate = true
  }, [dummy])

  useFrame(({ clock, scene }) => {
    const t = clock.elapsedTime
    const day = scene.userData.day ?? 0
    // Left-hand traffic on outer boulevard: car eastbound, scooter westbound
    car.current.position.x = -29 + ((t * 3.3 + 24) % 72)
    carDist.current = t * 3.3
    bike.current.position.x = 38 - ((t * 4.1 + 12) % 72)
    bikeDist.current = t * 4.1

    const phase = t % 14 < 7 ? 2 : t % 14 < 9 ? 1 : 0
    if (active.current !== phase) {
      active.current = phase
      signals.forEach(([x, z, a], n) => {
        for (let i = 0; i < 3; i++) {
          light.current.setMatrixAt(
            3 * n + i,
            new T.Matrix4().makeTranslation(x + Math.sin(a) * 0.165, 3.43 - i * 0.43, z + Math.cos(a) * 0.165),
          )
          light.current.setColorAt(
            3 * n + i,
            color.set(['#ff4530', yellow, '#30f088'][i]).multiplyScalar(i === phase ? 1.85 : 0.06),
          )
        }
      })
      light.current.instanceColor!.needsUpdate = true
      light.current.instanceMatrix.needsUpdate = true
    }

    // Fade warm streetlamp ground pools smoothly as morning daylight arrives
    const mat = lampsGlow.current.material as T.MeshBasicMaterial
    mat.opacity = 0.24 * (1 - T.MathUtils.smoothstep(day, 0.25, 0.85))
  })

  const poolTex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const ctx = c.getContext('2d')!
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'rgba(255,214,132,0.85)')
    g.addColorStop(0.5, 'rgba(255,196,108,0.28)')
    g.addColorStop(1, 'rgba(255,180,88,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
    return new T.CanvasTexture(c)
  }, [])
  useEffect(() => () => poolTex.dispose(), [poolTex])

  return (
    <>
      <group ref={car} rotation-y={Math.PI / 2} position-z={30.8}>
        <Vehicle fleet travel={carDist} lights color="#d45f3c" />
        <Soft />
      </group>
      <group ref={bike} rotation-y={-Math.PI / 2} position-z={33.1}>
        <Vehicle scooter fleet travel={bikeDist} lights color="#5c919b" />
        <Soft w={1.3} d={2.5} />
      </group>
      <instancedMesh args={[undefined, undefined, signals.length * 3]} ref={light}>
        <sphereGeometry args={[0.145, 14, 10]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh args={[undefined, undefined, lampPositions.length]} ref={lampsGlow}>
        <planeGeometry args={[6.4, 6.4]} />
        <meshBasicMaterial
          map={poolTex}
          transparent
          opacity={0.24}
          depthWrite={false}
          blending={T.AdditiveBlending}
          toneMapped={false}
        />
      </instancedMesh>
    </>
  )
}

export default function Campus() {
  const k = useMemo(campus, [])
  return (
    <>
      <Parts kit={k} />
      <StreetDetails />
      <Sign x={-6.614} y={4} z={7} w={3.4} h={0.8} text="FirstGear" angle={Math.PI / 2} fg={yellow} emissive />
      <Sign x={-6.614} y={3.4} z={7} w={3.4} h={0.35} text="DRIVING  ACADEMY" angle={Math.PI / 2} />
      <Sign x={16} y={4.45} z={-9.72} w={8} h={1.45} text="RTO  ·  PUNE" />
      {stops.map(([x, z, text, angle]) => (
        <Sign
          key={text}
          text={text}
          x={x + 0.19 * Math.sin(angle)}
          y={2.37}
          z={z + 0.19 * Math.cos(angle)}
          w={2.46}
          h={0.52}
          angle={angle}
          bg={yellow}
          fg={ink}
          solidBack
        />
      ))}
      {/* Parked fleet cars inside central island */}
      {[0, 1, 3, 4].map((i) => (
        <group key={i} position={[6.15 + i * 2.55, 0.21, 3.42]}>
          <Vehicle color={['#dfd4bc', '#c94927', '', '#437384', '#cfd2ce'][i]} lights={false} fleet />
          <Soft y={0.022} />
        </group>
      ))}
      {/* Parked training scooters beside Academy front entrance */}
      {[0, 1].map((i) => (
        <group key={'sc-' + i} position={[-6.0 + i * 0.72, 0.16, 12.1]} rotation-y={0.4}>
          <Vehicle scooter fleet color={i === 0 ? '#e69f28' : '#4a858d'} lights={false} />
          <Soft w={1.1} d={2.2} y={0.015} />
        </group>
      ))}
      <Traffic />
    </>
  )
}
