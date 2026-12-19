import { useEffect, useMemo } from 'react'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type XYZ = [number, number, number]
const black = '#121a23'
const nickel = '#abb9c3'

// The two source models have normals but no UVs. Bake local shading into
// derived geometry, keeping the shared GLTF untouched for the fleet.
export function finishPart(part: T.Mesh) {
  const g = part.geometry.clone()
  const p = g.getAttribute('position')
  const shade = new T.Float32BufferAttribute(new Float32Array(p.count * 3), 3)
  const c = new T.Color()
  const body = part.name === 'enamel'
  const bike = !part.position.x
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i)
    if (body) {
      // A warm lower return and more saturated sills under the gloss.
      const light = T.MathUtils.smoothstep(y, 0.15, 0.89)
      c.setRGB(0.65 + 0.35 * light, 0.45 + 0.55 * light, 0.54 + 0.46 * light)
    } else {
      const r = Math.hypot(y, p.getZ(i))
      const rotor = r < (bike ? 0.12 : 0.16)
      const shoulder = r > (bike ? 0.217 : 0.276)
      const bead = r < (bike ? 0.159 : 0.214)
      c.set(
        rotor ? '#454952' : shoulder ? '#16191e' : bead ? '#202229' : '#323439',
      )
    }
    shade.setXYZ(i, c.r, c.g, c.b)
  }
  return g.setAttribute('color', shade)
}

// One extra draw per hero. Dimensions in metres in the GLB's +Z forward frame.
function fittings(scooter: boolean) {
  const parts: T.BufferGeometry[] = []
  function add(g: T.BufferGeometry, color: string) {
    const piece = g.index ? g.toNonIndexed() : g
    const colors = new T.Float32BufferAttribute(
      new Float32Array(piece.getAttribute('position').count * 3),
      3,
    )
    const c = new T.Color(color)
    for (let i = 0; i < colors.count; i++) colors.setXYZ(i, c.r, c.g, c.b)
    parts.push(piece.setAttribute('color', colors).deleteAttribute('uv'))
  }
  function block(color: string, at: XYZ, size: XYZ, bevel = 0, pitch = 0) {
    const g = bevel
      ? new RoundedBoxGeometry(...size, 1, bevel)
      : new T.BoxGeometry(...size)
    add(g.rotateX(pitch).translate(...at), color)
  }
  function rail(color: string, width: number, ...path: XYZ[]) {
    const line = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)))
    add(new T.TubeGeometry(line, (path.length - 1) * 3, width, 6), color)
  }
  if (scooter) {
    // Rear rack stays, seat piping, floor ribs and the chrome leg shield bead.
    for (const d of [-1, 1]) {
      rail(
        nickel,
        0.012,
        [d * 0.16, 0.66, -0.661],
        [d * 0.186, 0.76, -0.696],
        [d * 0.15, 0.854, -0.768],
      )
      rail(
        '#d39c5c',
        0.007,
        [0, 0.779, -0.064],
        [d * 0.15, 0.779, -0.112],
        [d * 0.196, 0.779, -0.243],
        [d * 0.196, 0.779, -0.557],
        [d * 0.155, 0.779, -0.681],
        [0, 0.779, -0.731],
      )
      rail(
        nickel,
        0.009,
        [d * 0.189, 0.335, 0.383],
        [d * 0.237, 0.629, 0.497],
        [d * 0.227, 0.866, 0.462],
      )
      for (const x of [0.055, 0.113])
        block('#5c5d5d', [d * x, 0.355, 0.096], [0.016, 0.007, 0.292])
      for (let i = 0; i < 3; i++)
        block(
          black,
          [d * 0.216, 0.577, -0.29 - 0.048 * i],
          [0.012, 0.084, 0.018],
          0.005,
          -0.32,
        )
    }
    block(nickel, [0, 0.883, 0.624], [0.18, 0.015, 0.009])
    block(black, [0, 0.675, 0.582], [0.108, 0.099, 0.013], 0.006, -0.15)
    rail(
      nickel,
      0.009,
      [-0.037, 0.647, 0.599],
      [-0.017, 0.704, 0.59],
      [0.037, 0.704, 0.59],
    )
    rail(
      nickel,
      0.008,
      [-0.009, 0.647, 0.599],
      [0.003, 0.676, 0.595],
      [0.024, 0.676, 0.595],
    )
  } else {
    // Cover the uncut body shell below the glass with a dark cabin liner.
    block('#111b23', [0, 0.88, -0.487], [1.556, 0.11, 2.32], 0.04)
    block('#302e30', [0, 0.944, -1.332], [1.363, 0.172, 0.231], 0.064)
    // Two front seats plus the right-hand steering wheel and interior mirror.
    block('#222933', [0, 0.891, 0.469], [1.465, 0.125, 0.45], 0.052)
    block(black, [0, 1.363, 0.128], [0.026, 0.124, 0.027])
    block('#333842', [0, 1.316, 0.128], [0.244, 0.074, 0.048], 0.021)
    add(
      new T.TorusGeometry(0.151, 0.018, 6, 28)
        .rotateX(-0.54)
        .translate(-0.391, 0.96, 0.223),
      black,
    )
    block(black, [-0.391, 0.96, 0.223], [0.286, 0.046, 0.05], 0.018)
    for (const d of [-1, 1]) {
      const side = 0.382 * d
      block(
        '#55433b',
        [side, 0.927, -0.325],
        [0.478, 0.435, 0.193],
        0.078,
        -0.13,
      )
      block(
        '#976443',
        [side, 1.192, -0.361],
        [0.276, 0.19, 0.148],
        0.061,
        -0.13,
      )
      block('#544841', [side, 1.031, -1.32], [0.255, 0.214, 0.143], 0.064)
      // Parallel wipers follow the swept windscreen.
      rail(
        black,
        0.011,
        [side * 0.78 - 0.284, 0.96, 0.705],
        [side * 0.78, 0.939, 0.731],
        [side * 0.78 + 0.27, 0.918, 0.756],
      )
      rail(
        black,
        0.009,
        [side * 0.78, 0.939, 0.731],
        [side * 0.78 + 0.139, 0.872, 0.811],
      )
      rail(
        '#2d3339',
        0.012,
        [d * 0.821, 0.892, 0.625],
        [d * 0.83, 0.888, -0.445],
        [d * 0.823, 0.923, -1.57],
      )
      // Twin reflector partitions, marker and lower intake fins.
      for (const dx of [-0.057, 0.057])
        block('#3c424b', [d * (0.51 + dx), 0.63, 2.053], [0.012, 0.075, 0.007])
      block('#f68a1a', [d * 0.65, 0.568, 2.046], [0.052, 0.018, 0.012], 0.005)
      for (let j = 0; j < 3; j++)
        block(
          '#56616b',
          [d * 0.403, 0.323 + j * 0.044, 2.008],
          [0.17, 0.011, 0.007],
        )
    }
    // FirstGear monogram in relief over the radiator bars.
    block('#13191e', [0, 0.61, 2.04], [0.194, 0.147, 0.021], 0.009)
    rail(
      nickel,
      0.014,
      [-0.071, 0.561, 2.054],
      [-0.04, 0.648, 2.054],
      [-0.03, 0.658, 2.054],
      [0.07, 0.658, 2.054],
    )
    rail(
      nickel,
      0.013,
      [-0.018, 0.561, 2.054],
      [-0.001, 0.607, 2.054],
      [0.004, 0.612, 2.054],
      [0.044, 0.612, 2.054],
    )
  }
  return mergeGeometries(parts)
}

export function VehicleFittings({ scooter }: { scooter: boolean }) {
  const geometry = useMemo(() => fittings(scooter), [scooter])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial vertexColors metalness={0.28} roughness={0.44} />
    </mesh>
  )
}
