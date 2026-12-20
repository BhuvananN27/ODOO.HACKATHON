import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const ink = '#141923',
  slate = '#2d3745',
  charcoal = '#1d222b',
  chrome = '#cfd8e0',
  gunmetal = '#4c5664',
  brass = '#ffc552',
  caliper = '#b84222'

// The GLBs use metres, Y up, Z forward. Bake tiny trim pieces together
// in model space so detail costs one draw per assembly.
function assembly() {
  const parts: T.BufferGeometry[] = []
  function add(geometry: T.BufferGeometry, tint: string, x: number, y: number, z: number) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    if (!g.attributes.normal) g.computeVertexNormals()
    // Ensure consistent attributes before merging
    if (g.attributes.uv) g.deleteAttribute('uv')
    g.translate(x, y, z)
    const color = new T.Color(tint)
    const colors = new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)
    for (let i = 0; i < colors.count; i++) colors.setXYZ(i, color.r, color.g, color.b)
    parts.push(g.setAttribute('color', colors))
  }
  function block(
    tint: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0,
    pitch = 0,
    roll = 0,
    yaw = 0,
  ) {
    const g = r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d)
    if (pitch) g.rotateX(pitch)
    if (roll) g.rotateZ(roll)
    if (yaw) g.rotateY(yaw)
    add(g, tint, x, y, z)
  }
  function cyl(
    tint: string,
    x: number,
    y: number,
    z: number,
    rt: number,
    rb: number,
    h: number,
    seg = 16,
    pitch = 0,
    roll = 0,
  ) {
    const g = new T.CylinderGeometry(rt, rb, h, seg)
    if (pitch) g.rotateX(pitch)
    if (roll) g.rotateZ(roll)
    add(g, tint, x, y, z)
  }
  return { block, add, cyl, finish: () => mergeGeometries(parts, false) }
}

export function cabin() {
  const { add, block, cyl, finish } = assembly()
  // Floor pan, console tunnel, rear parcel shelf and inner door cards.
  block(ink, 0, 0.862, -0.444, 1.536, 0.1, 2.088, 0.044, 0.036)
  block(charcoal, 0, 0.915, 0.485, 1.46, 0.115, 0.365, 0.046)
  // Upper soft-touch dashboard cowl & passenger airbag seam
  block(ink, 0, 0.968, 0.455, 1.42, 0.042, 0.295, 0.02, 0.06)
  // Instrument binnacle hood over the RHD driver dials (-X is right side facing +Z)
  block(charcoal, -0.359, 1.028, 0.448, 0.34, 0.092, 0.14, 0.034)
  // Center infotainment screen bezel & vents
  block(ink, 0, 0.978, 0.315, 0.24, 0.135, 0.03, 0.014, -0.18)
  block('#24384e', 0, 0.978, 0.3, 0.21, 0.105, 0.012, 0.006, -0.18)
  for (const x of [-0.57, -0.15, 0.15, 0.57]) {
    block(chrome, x, 0.955, 0.31, 0.075, 0.044, 0.02, 0.009)
  }
  // Center console, gear shifter boot & knob, handbrake
  block(ink, 0, 0.84, -0.02, 0.21, 0.13, 0.72, 0.03)
  cyl(charcoal, -0.01, 0.92, 0.12, 0.018, 0.048, 0.08, 10)
  cyl(chrome, -0.01, 0.98, 0.12, 0.009, 0.009, 0.09, 8)
  add(new T.SphereGeometry(0.024, 10, 8), '#232830', -0.01, 1.03, 0.12)
  block(ink, 0.03, 0.92, -0.14, 0.032, 0.034, 0.22, 0.01, -0.25)
  // Dual-control instructor brake pedal on passenger (+X) footwell side
  cyl(gunmetal, 0.36, 0.82, 0.36, 0.01, 0.01, 0.18, 8, -0.4)
  block(brass, 0.36, 0.74, 0.31, 0.068, 0.048, 0.016, 0.006, -0.35)

  // Rear bench with two-tone bolster & twin headrests
  block(slate, 0, 0.981, -1.137, 1.34, 0.218, 0.17, 0.068, -0.168)
  block('#475361', 0, 0.995, -1.07, 1.18, 0.165, 0.06, 0.026, -0.168)
  for (const side of [-1, 1]) {
    const x = 0.359 * side
    // Inner door armrest & trim line
    block(charcoal, 0.73 * side, 0.92, -0.16, 0.055, 0.08, 0.82, 0.024)
    block('#524036', x, 1.0, -0.289, 0.56, 0.329, 0.182, 0.071, -0.155)
    // Rich tan suede seat inserts for strong silhouette readability through glass
    block('#a2724c', x, 1.033, -0.214, 0.388, 0.238, 0.086, 0.04, -0.155)
    block('#3d2f28', x, 1.033, -0.205, 0.14, 0.215, 0.06, 0.02, -0.155)
    // Headrest twin chrome posts + rounded bolster headrest
    for (const dx of [-0.055, 0.055]) cyl(chrome, x + dx, 1.155, -0.316, 0.009, 0.009, 0.09, 8, -0.155)
    block('#57453c', x, 1.242, -0.332, 0.295, 0.168, 0.125, 0.052, -0.155)
    // Rear headrests
    for (const dx of [-0.05, 0.05]) cyl(chrome, x + dx, 1.095, -1.148, 0.008, 0.008, 0.07, 8, -0.155)
    block(slate, x, 1.162, -1.158, 0.28, 0.15, 0.112, 0.045)
    // Sun visors tucked under roofline
    block('#262c35', x, 1.358, 0.41, 0.39, 0.024, 0.14, 0.01, -0.12)
  }
  // Right-hand drive steering wheel with spoke hubs & chrome horn ring
  add(new T.TorusGeometry(0.143, 0.019, 8, 24).rotateX(-0.4), ink, -0.359, 1.007, 0.21)
  block(ink, -0.359, 0.996, 0.213, 0.254, 0.044, 0.06, 0.019)
  block(ink, -0.359, 0.945, 0.228, 0.042, 0.11, 0.036, 0.012, -0.4)
  block(chrome, -0.359, 0.996, 0.181, 0.068, 0.04, 0.016, 0.006)
  // Interior rearview mirror & stalk
  block(ink, 0, 1.309, 0.181, 0.024, 0.129, 0.028)
  block(slate, 0, 1.251, 0.175, 0.245, 0.077, 0.043, 0.019)
  return finish()
}

export function brightwork(scooter: boolean) {
  const { block, add, cyl, finish } = assembly()
  if (scooter) {
    // Pillion rails, heat shield, leg-shield cooling louvers, chrome headlight bezel,
    // brake levers, floorboard grip ribs, and rear plate bracket.
    for (const s of [-1, 1]) {
      block(chrome, s * 0.125, 0.758, -0.662, 0.027, 0.222, 0.03, 0.012, 0.23)
      block(slate, s * 0.145, 0.892, -0.667, 0.024, 0.02, 0.248, 0.008)
      block(slate, s * 0.213, 0.576, -0.364, 0.016, 0.024, 0.312, 0.006)
      // Handlebar brake levers
      block(chrome, s * 0.22, 1.058, 0.355, 0.115, 0.016, 0.026, 0.007, 0, s * 0.08)
      // Rubber grip end weights
      cyl(chrome, s * 0.32, 1.078, 0.388, 0.024, 0.024, 0.024, 12, 0, Math.PI / 2)
      // Floorboard longitudinal grip ribs
      for (let r = 0; r < 2; r++) {
        block(ink, s * (0.065 + r * 0.055), 0.354, 0.095, 0.018, 0.012, 0.29, 0.005)
      }
      // Side footboard passenger pegs folded
      block(gunmetal, s * 0.215, 0.38, -0.34, 0.036, 0.026, 0.09, 0.008)
    }
    // Front leg-shield louvers & chrome necktie crest
    for (let j = 0; j < 4; j++)
      block(ink, 0, 0.646 - j * 0.031, 0.586 + j * 0.001, 0.168 - j * 0.018, 0.013, 0.018, 0.006)
    for (let j = -2; j <= 2; j++) block(chrome, 0.033 * j, 0.884, 0.626, 0.005, 0.124, 0.008)
    // Chrome surround ring around front headlamp pod
    add(new T.TorusGeometry(0.082, 0.011, 8, 24), chrome, 0, 0.996, 0.505)
    // Rear grab bar, exhaust canister + brushed heat shield, mudflap plate mount
    block(slate, 0, 0.897, -0.764, 0.32, 0.034, 0.034, 0.012)
    block(ink, 0.162, 0.226, -0.601, 0.124, 0.119, 0.544, 0.054, -0.14)
    block(chrome, 0.224, 0.235, -0.62, 0.025, 0.082, 0.39, 0.011, -0.14)
    cyl(gunmetal, 0.162, 0.205, -0.87, 0.036, 0.038, 0.05, 12, Math.PI / 2 - 0.14)
    block(ink, 0, 0.455, -0.74, 0.18, 0.095, 0.022, 0.006, 0.28)
    return finish()
  }

  // Windscreen cowl seal, resting twin wipers, rear window seal & rear wiper
  block(ink, 0, 0.831, 0.814, 1.369, 0.034, 0.048, 0.015)
  block(ink, 0, 0.944, -1.727, 1.34, 0.024, 0.045, 0.011)
  block(ink, 0, 0.986, -1.718, 0.78, 0.023, 0.021, 0.008, 0.36, -0.057)
  // Rear wiper arm & pivot cap
  cyl(ink, -0.04, 0.958, -1.742, 0.022, 0.026, 0.032, 10, Math.PI / 2)
  block(ink, 0.12, 0.996, -1.745, 0.34, 0.018, 0.018, 0.006, 0, 0.16)
  // Subtle roof radio antenna mast (short sporty whip)
  cyl(ink, 0, 1.498, -1.04, 0.018, 0.032, 0.044, 10)
  cyl(charcoal, 0, 1.59, -1.11, 0.005, 0.008, 0.22, 8, -0.68)
  // Roof L-sign black rubber base gasket & magnetic plinth pads
  block(ink, 0, 1.522, -0.34, 0.81, 0.032, 0.302, 0.014)
  for (const s of [-1, 1]) {
    block(charcoal, s * 0.31, 1.502, -0.34, 0.11, 0.03, 0.24, 0.01)
  }
  // Twin exhaust tailpipe tip under rear bumper
  for (const dx of [0.46, 0.56]) {
    cyl(chrome, dx, 0.21, -2.015, 0.034, 0.034, 0.11, 14, Math.PI / 2)
    cyl(ink, dx, 0.21, -2.071, 0.026, 0.026, 0.012, 12, Math.PI / 2)
  }

  for (const s of [-1, 1]) {
    // Front wipers with blade arms
    block(ink, 0.31 * s, 0.861, 0.803, 0.519, 0.022, 0.022, 0.008, 0, -0.052)
    block(ink, 0.31 * s - 0.1, 0.839, 0.822, 0.219, 0.02, 0.023, 0.008, 0, 0.156)
    // Side window beltline weatherstrip + bright chrome trim strip
    block(ink, 0.824 * s, 0.868, -0.451, 0.032, 0.036, 2.158, 0.013, 0.034)
    block(chrome, 0.839 * s, 0.861, -0.451, 0.012, 0.014, 2.162, 0.005, 0.034)
    // Side rub strips tied into wheel arches with subtle satin chrome accent
    block(ink, 0.901 * s, 0.288, 0, 0.026, 0.07, 1.729, 0.01)
    block(chrome, 0.916 * s, 0.305, 0, 0.009, 0.011, 1.723)
    // Sculpted door handle recess shadow cup
    block(charcoal, 0.896 * s, 0.735, -0.295, 0.018, 0.052, 0.165, 0.009)
    block(chrome, 0.913 * s, 0.736, -0.295, 0.018, 0.026, 0.142, 0.008)
    // Subtle stamped fuel filler flap panel gap on rear left fender
    if (s === 1) {
      block('#694816', 0.902, 0.69, -1.04, 0.008, 0.145, 0.175, 0.004)
      block('#d48b1b', 0.904, 0.69, -1.04, 0.007, 0.132, 0.162, 0.004)
    }
    // Moulded mud flaps tucked neatly behind front & rear arches
    for (const zf of [0.89, -1.64]) {
      block(charcoal, 0.74 * s, 0.18, zf, 0.24, 0.17, 0.026, 0.008, 0.08)
    }

    // Recessed fog lamp surrounds with chrome ring + dark mesh intake bezel
    block(ink, 0.571 * s, 0.311, 2.002, 0.205, 0.094, 0.036, 0.016)
    add(new T.TorusGeometry(0.036, 0.006, 8, 18), chrome, 0.571 * s, 0.311, 2.022)
    // Amber side marker corner strip next to projector lamp
    block('#ff8c22', 0.692 * s, 0.612, 2.046, 0.024, 0.118, 0.015, 0.006)

    // Sculpted projector headlamp housings (twin dark anodized pods + chrome rings)
    // replacing the blocky white stripes with true automotive optics!
    block(ink, 0.51 * s, 0.618, 2.036, 0.365, 0.138, 0.022, 0.01)
    for (const ox of [-0.086, 0.086]) {
      add(new T.TorusGeometry(0.044, 0.006, 8, 22), chrome, 0.51 * s + ox, 0.625, 2.05)
      cyl(gunmetal, 0.51 * s + ox, 0.625, 2.044, 0.032, 0.038, 0.018, 16, Math.PI / 2)
    }
    // Lower crisp chrome LED daytime-running light blade
    block(chrome, 0.51 * s, 0.556, 2.05, 0.31, 0.01, 0.014, 0.004)

    // Rear sculpted smoked tail-light frame with LED dividers & reverse pocket
    block(ink, 0.57 * s, 0.626, -2.034, 0.335, 0.148, 0.026, 0.012)
    block('#5e110c', 0.57 * s, 0.626, -2.046, 0.302, 0.122, 0.014, 0.008)
    // Bright chrome LED horizontal signature divider bar inside tail lamp
    block(chrome, 0.57 * s, 0.606, -2.053, 0.25, 0.009, 0.012, 0.003)
    // Clear reverse light lens segment
    block('#d8e2e8', 0.45 * s, 0.59, -2.053, 0.068, 0.028, 0.01, 0.004)
    // Rear bumper red reflector strips
    block('#b32018', 0.61 * s, 0.285, -2.012, 0.16, 0.032, 0.014, 0.006)

    // Slender bonnet shut-lines following taper to wheel arch
    const points = [
      [0.698, 0.805, 0.855],
      [0.692, 0.788, 1.26],
      [0.676, 0.776, 1.548],
      [0.661, 0.786, 1.654],
      [0.625, 0.77, 1.79],
      [0.583, 0.745, 1.882],
      [0.518, 0.731, 1.932],
    ]
    const curve = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(s * x, y, z)))
    add(new T.TubeGeometry(curve, 18, 0.0048, 5), gunmetal, 0, 0, 0)
  }

  // Front grille chrome horizontal wing slats + raised FirstGear chevron badge front & rear
  for (const gy of [0.562, 0.606, 0.65]) {
    block(chrome, 0, gy, 2.036, 0.56, 0.009, 0.014, 0.004)
  }
  for (const s of [-1, 1]) {
    block(chrome, 0, 0.611, 2.035 * s, 0.156, 0.14, 0.018, 0.009)
    block(ink, 0, 0.611, 2.046 * s, 0.138, 0.124, 0.012, 0.006)
    block(brass, -0.035 * s, 0.611, 2.054 * s, 0.017, 0.078, 0.007, 0, 0, -0.36 * s)
    block(brass, 0.005 * s, 0.65, 2.054 * s, 0.084, 0.017, 0.007)
    block(brass, 0.007 * s, 0.616, 2.054 * s, 0.047, 0.014, 0.007)
  }
  // Licence plate mounting screws
  for (const s of [-1, 1]) {
    for (const sx of [-0.18, 0.18]) {
      cyl(chrome, sx, 0.37, 2.044 * s, 0.006, 0.006, 0.01, 8, Math.PI / 2)
    }
  }
  // High-mounted rear CHMSL brake spoiler strip
  block(ink, 0, 1.337, -1.521, 0.452, 0.045, 0.052, 0.018)
  block('#fd2723', 0, 1.337, -1.548, 0.41, 0.026, 0.012, 0.005)
  return finish()
}

export function wheelTrim() {
  const { add, block, cyl, finish } = assembly()
  // Darkened inner backing plate so daylight never leaks through wheel spokes
  add(new T.CircleGeometry(0.185, 24).rotateY(Math.PI / 2), '#101318', 0.012, 0, 0)
  // Machined ventilated brake rotor disc
  add(new T.RingGeometry(0.045, 0.156, 32).rotateY(Math.PI / 2), '#818a96', 0.039, 0, 0)
  add(new T.RingGeometry(0.082, 0.132, 32).rotateY(Math.PI / 2), '#646b78', 0.041, 0, 0)
  // Painted brake caliper peeking boldly through the front quadrant of the rim!
  block(caliper, 0.055, 0.04, 0.125, 0.045, 0.11, 0.068, 0.014, 0.32)
  // Rolled machined lip + subtle molded tire sidewall highlight ring
  for (const [r, thickness, x, tint] of [
    [0.196, 0.008, 0.126, chrome],
    [0.252, 0.0035, 0.141, '#323842'],
  ] as const) {
    add(new T.TorusGeometry(r, thickness, 6, 36).rotateY(Math.PI / 2), tint, x, 0, 0)
  }
  // Four chrome lug nuts ringing the brass FirstGear hub cap
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI / 2) + Math.PI / 4
    cyl(chrome, 0.106, Math.sin(a) * 0.048, Math.cos(a) * 0.048, 0.009, 0.009, 0.02, 8, 0, Math.PI / 2)
  }
  add(new T.CircleGeometry(0.026, 16).rotateY(Math.PI / 2), brass, 0.109, 0, 0)
  return finish()
}
