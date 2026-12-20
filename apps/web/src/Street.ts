import { Kit, ink, cream, yellow, metal, rubber } from './Set'

const paving = ['#c8bdb0', '#c2b6a6', '#b7ad9f', '#cabdad']
const foliage = ['#637d3f', '#4a683c', '#7c9040', '#8fa04b', '#3f5a38']

type StreetKit = Pick<Kit, 'box' | 'detail' | 'leaves' | 'rod' | 'light'>

// The short approach to each building gets the most detailed street furniture.
export function forecourts(k: StreetKit) {
  const b = k.box,
    d = k.detail

  // Multi-stem stylized botanical shrub with leaf rosette & crisp bloom accents
  function shrub(x: number, y: number, z: number, r: number, seed: number) {
    const yaw = seed * 1.3
    k.leaves.push([x, y, z, r * 1.05, r * 0.62, r * 0.92, foliage[seed % 5], yaw, 0.08, 0.05])
    k.leaves.push([
      x + r * 0.28 * Math.cos(yaw),
      y + r * 0.22,
      z + r * 0.28 * Math.sin(yaw),
      r * 0.72,
      r * 0.52,
      r * 0.68,
      foliage[(seed + 2) % 5],
      yaw + 1.1,
      -0.12,
      0.08,
    ])
  }

  function planter(x: number, z: number) {
    b(x, 0.35, z, 2.26, 0.42, 0.72, '#ab5e3a')
    b(x, 0.565, z, 2.34, 0.08, 0.8, '#da8a5b')
    d(x, 0.61, z, 2.12, 0.025, 0.64, '#3e2923')
    // Sculpted terracotta leaf stems + marigold & bougainvillea blossoms
    for (let i = 0; i < 8; i++) {
      const cx = x - 0.92 + i * 0.262,
        cz = z + 0.09 * Math.sin(i * 4.2)
      shrub(cx, 0.71, cz, 0.21 + 0.06 * Math.cos(2 * i + x), i)
      if (i % 2 === 0) {
        k.leaves.push([
          cx + 0.05 * Math.sin(i),
          0.92 + 0.05 * Math.cos(2 * i + x),
          cz + 0.05,
          0.075,
          0.07,
          0.085,
          i % 4 === 0 ? '#f7b93c' : '#e0583c',
          i * 0.8,
        ])
      }
    }
  }

  function bench(x: number, z: number, angle = 0) {
    const s = Math.sin(angle),
      c = Math.cos(angle)
    const put = (ox: number, oy: number, oz: number, w: number, h: number, l: number, col: string, pitch = 0) => {
      b(x + ox * c + oz * s, oy, z - ox * s + oz * c, w, h, l, col, angle, 0, pitch)
    }
    put(0, 0.44, 0, 0.54, 0.09, 1.9, ink)
    for (let i = 0; i < 4; i++) d(x + (i - 1.5) * 0.125, 0.52, z, 0.1, 0.065, 1.92, '#c07e4e', angle)
    // Slatted timber backrest for unmistakable silhouette readability
    for (let i = 0; i < 2; i++) d(x - 0.23, 0.72 + i * 0.14, z, 0.06, 0.11, 1.92, '#b06d42', angle)
    for (const lz of [-0.76, 0.76]) {
      put(0, 0.31, lz, 0.52, 0.28, 0.11, metal)
      put(-0.22, 0.65, lz, 0.08, 0.44, 0.08, metal)
    }
  }

  // ---- Civic RTO Pune Building forecourt ----
  for (let i = 0; i < 18; i++) {
    for (let j = 0; j < 2; j++) d(8.5 + i, 0.166, -9.87 + j * 0.94, 0.985, 0.028, 0.925, paving[(i * 5 + j * 3) % 4])
  }
  for (let j = 0; j < 2; j++) b(16, 0.19 + j * 0.095, -9.67 - j * 0.19, 3.68 - j * 0.28, 0.13, 1.37 - j * 0.38, '#e3d5be')
  b(16, 0.345, -9.82, 2.13, 0.03, 0.58, rubber)
  // Dark sandstone plinth trim course along RTO facade base
  b(16, 0.42, -10.35, 12.16, 0.52, 0.18, '#91745c')
  // Rainwater downpipes + exterior AC condenser units on RTO sides
  for (const s of [-1, 1]) {
    k.rod(16 + s * 5.88, 3.1, -10.22, 0.055, 6.0, metal)
    const x = 16 + s * 1.98
    b(x, 0.45, -8.65, 0.36, 0.59, 0.35, '#a55738')
    b(x, 0.74, -8.65, 0.39, 0.055, 0.38, cream)
    b(x, 1.62, -8.65, 0.2, 1.8, 0.19, '#e4d8bf')
    b(x, 2.4, -8.65, 0.37, 0.13, 0.32, '#c2936d')
    d(16 + s * 0.19, 1.21, -9.85, 0.046, 0.59, 0.055, cream)
    for (const y of [0.96, 1.48]) d(16 + s * 0.19, y, -9.91, 0.046, 0.06, 0.12, metal)
    planter(16 + s * 3.64, -9.49)
    // Terracotta architectural fins flanking the RTO roof sign
    for (let i = 0; i < 6; i++) d(16 + s * (4.17 + i * 0.148), 4.42, -10.15, 0.073, 2.48, 0.53, '#c77953')
    // Subtle glowing entrance bollard lamps beside steps
    k.rod(16 + s * 2.55, 0.45, -8.28, 0.075, 0.65, ink)
    k.light(16 + s * 2.55, 0.82, -8.28, 0.12, 0.18, 0.12, '#ffd892')
  }
  for (const y of [1.08, 1.18]) d(16, y, -9.955, 2.4, 0.045, 0.023, '#c3c4b3')
  b(16, 2.71, -9.39, 5.21, 0.12, 2.26, '#d2764e')
  for (let i = 0; i < 12; i++) d(13.6 + i * 0.436, 2.79, -9.37, 0.045, 0.044, 2.16, '#ae5c43')
  k.light(16, 2.435, -8.7, 2.76, 0.036, 0.09, '#ffdb9a')
  for (const y of [3.55, 5.26]) b(16, y, -9.68, 8.4, 0.065, 0.11, '#d39565')
  for (const x of [10.2, 21.8]) {
    b(x, 3.03, -10.18, 0.32, 5.67, 0.42, '#b06548')
    b(x, 0.56, -10.05, 0.52, 0.82, 0.63, '#dfbe92')
  }
  // Wall-mounted AC outdoor unit on right wall of RTO building
  b(22.15, 3.65, -13.1, 0.38, 0.62, 0.92, '#cfd5dc')
  k.rod(22.35, 3.65, -13.1, 0.22, 0.06, ink, 0, Math.PI / 2)

  // ---- FirstGear Academy street-side entrance ----
  for (let i = 0; i < 8; i++) d(-5.73, 0.232, 5.24 + i * 0.5, 1.34, 0.057, 0.48, paving[i % 4])
  d(-6.26, 0.269, 7, 0.45, 0.033, 2.65, ink)
  for (const s of [-1, 1]) {
    const z = 7 + s * 1.49
    b(-6.54, 1.43, z, 0.32, 2.39, 0.15, '#394858')
    d(-6.32, 1.26, 7 + s * 0.14, 0.08, 0.52, 0.045, cream)
    for (const y of [1.04, 1.48]) d(-6.4, y, 7 + s * 0.14, 0.19, 0.05, 0.045, metal)
    for (let i = 0; i < 4; i++) d(-6.87, 4.48, 7 + s * (1.78 + i * 0.12), 0.59, 2.86, 0.06, '#a77840')
  }
  d(-6.44, 1.43, 7, 0.067, 2.39, 0.067, ink)
  d(-6.43, 1.14, 7, 0.067, 0.081, 2.53, yellow)
  k.light(-6.12, 2.59, 7, 0.11, 0.052, 2.89, '#ffd789')
  for (let i = 0; i < 11; i++) d(-6.48, 2.86, 5.05 + i * 0.39, 1.24, 0.04, 0.061, '#986324')
  // Academy exterior entrance bench & bollard lamp
  bench(-5.8, 10.6, 0)
  k.rod(-5.45, 0.42, 4.95, 0.07, 0.65, ink)
  k.light(-5.45, 0.78, 4.95, 0.11, 0.16, 0.11, '#ffd892')

  // Verge pavers & manicured botanical hedge clusters along right straight
  for (let i = 0; i < 22; i++) d(28.18, 0.171, -4.5 + i * 1.125, 1.22, 0.028, 1.11, paving[i % 4])
  for (const z of [-3.4, 3.1, 10.87, 17.6]) {
    for (let j = 0; j < 8; j++) shrub(29.07 + 0.09 * Math.cos(j), 0.42, z - 1.64 + j * 0.46, 0.42 + 0.09 * Math.sin(j * 1.26 + z), j)
  }
  for (const z of [1, 3.76, 9.8, 13.7]) for (let j = 0; j < 5; j++) shrub(-5.82, 0.42, z - 0.7 + j * 0.32, 0.31 + 0.04 * Math.sin(z + j), j)

  // Central island groundcover, marigold accents, backlit benches & waste bin
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12,
      x = 11.25 + 1.6 * Math.cos(a),
      z = 8.15 + 1.6 * Math.sin(a)
    shrub(x, 0.62, z, 0.34 + 0.1 * Math.cos(a * 4), i)
    if (i % 3 === 0) k.leaves.push([x, 0.92 + 0.06 * Math.cos(a * 4), z, 0.11, 0.095, 0.11, '#fbb844', a])
  }
  bench(7.2, 8.93, 0)
  bench(15.3, 8.93, Math.PI)
  // Small corner island waste bin + bollard lamps
  k.rod(9.1, 0.56, 9.65, 0.18, 0.72, '#2d584e')
  k.rod(9.1, 0.94, 9.65, 0.2, 0.06, metal)
  for (const [bx, bz] of [
    [5.8, 9.8],
    [16.8, 9.8],
    [16.8, 2.2],
  ] as const) {
    k.rod(bx, 0.46, bz, 0.07, 0.64, ink)
    k.light(bx, 0.82, bz, 0.11, 0.16, 0.11, '#ffdc96')
  }
}

export function roadFinish(k: StreetKit) {
  const d = k.detail,
    b = k.box
  // Gutter seams, flush storm drains and reflective yellow road-edge cat-eyes.
  function gutter(x: number, z: number, horizontal: boolean, count: number) {
    const put = (along: number, y: number, w: number, h: number, l: number, color: string) => {
      if (horizontal) d(x + along, y, z, l, h, w, color)
      else d(x, y, z + along, w, h, l, color)
    }
    put(0, 0.004, 0.245, 0.008, count * 1.8, '#3d414c')
    for (let i = 0; i < count; i++) {
      const q = (i - (count - 1) / 2) * 1.8
      if (i % 5 === 1) {
        put(q, 0.009, 0.244, 0.008, 0.78, rubber)
        for (let j = 0; j < 10; j++) put(q - 0.35 + j * 0.077, 0.015, 0.216, 0.008, 0.043, metal)
      } else {
        put(q, 0.013, 0.135, 0.016, 0.159, rubber)
        put(q, 0.025, 0.1, 0.012, 0.11, yellow)
      }
    }
  }
  gutter(-4.66, 6.3, false, 7)
  gutter(27.15, 8.72, false, 11)
  gutter(19.12, 6.02, false, 6)
  gutter(11.45, 11.76, true, 8)
  gutter(12.18, 20.18, true, 15)
  gutter(15.76, -8.31, true, 8)

  // Yellow shoulder stripes cleanly broken at crossings
  for (const z of [12.06, 19.87])
    for (const [x, len] of [
      [9.12, 10.2],
      [17.54, 2.15],
    ])
      d(x, 0.01, z, len, 0.01, 0.115, yellow)
  for (const x of [19.52, 26.93]) d(x, 0.01, 6.67, 0.115, 0.01, 12.89, yellow)
  for (const x of [-4.46, 3.26]) d(x, 0.01, 6.56, 0.109, 0.01, 7.4, yellow)
  for (const x of [14.06, 16.54]) d(x, 0.011, x < 15 ? 14.76 : 18.76, 0.21, 0.011, x < 15 ? 4.66 : 1.65, cream)

  // Curved continuation dashes through both training turns
  for (const [x, z, phase] of [
    [4.26, 12.02, Math.PI / 2],
    [18.84, 12.02, 0],
  ]) {
    for (let i = 0; i < 4; i++) {
      const a = phase + ((i + 0.5) * Math.PI) / 8
      d(x + 5.72 * Math.cos(a), 0.01, z + 5.72 * Math.sin(a), 0.11, 0.011, 1.04, cream, -a)
    }
  }

  // Training bay wheel stops
  for (let n = 0; n < 5; n++) {
    const x = 6.15 + n * 2.55
    b(x, 0.282, 1.35, 1.49, 0.168, 0.23, rubber)
    for (const s of [-1, 1]) d(x + s * 0.47, 0.292, 1.35, 0.18, 0.17, 0.24, yellow)
  }

  // Raised reflector delineator posts along the outer bend
  for (let i = 0; i < 5; i++) {
    const angle = 0.14 + i * 0.314
    const x = 19 + 8.6 * Math.sin(angle),
      z = 12.08 + 8.6 * Math.cos(angle)
    if (i === 2) continue
    k.rod(x, 0.41, z, 0.081, 0.82, ink)
    k.rod(x, 0.69, z, 0.089, 0.11, yellow)
    k.rod(x, 0.82, z, 0.085, 0.049, cream)
  }
  // Low cast-iron manhole cover tucked cleanly along road verge
  k.rod(22.2, 0.008, 17.8, 0.36, 0.016, '#393e47')
  k.rod(22.2, 0.012, 17.8, 0.3, 0.014, '#525965')
  k.rod(1.8, 0.008, 16.5, 0.36, 0.016, '#393e47')
  k.rod(1.8, 0.012, 16.5, 0.3, 0.014, '#525965')
}
