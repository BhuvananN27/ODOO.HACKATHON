import * as T from 'three'

// Deterministic seeded PRNG (Mulberry32) so every render frame and capture matches exactly.
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function tileableValueNoise(size: number, freq: number, seed: number): Float32Array {
  const rand = rng(seed)
  const grid = new Float32Array(freq * freq)
  for (let i = 0; i < grid.length; i++) grid[i] = rand()
  const out = new Float32Array(size * size)
  const smooth = (f: number) => f * f * (3 - 2 * f)
  for (let y = 0; y < size; y++) {
    const gy = (y / size) * freq
    const y0 = Math.floor(gy) % freq
    const y1 = (y0 + 1) % freq
    const fy = smooth(gy - Math.floor(gy))
    for (let x = 0; x < size; x++) {
      const gx = (x / size) * freq
      const x0 = Math.floor(gx) % freq
      const x1 = (x0 + 1) % freq
      const fx = smooth(gx - Math.floor(gx))
      const v00 = grid[y0 * freq + x0]
      const v10 = grid[y0 * freq + x1]
      const v01 = grid[y1 * freq + x0]
      const v11 = grid[y1 * freq + x1]
      const nx0 = v00 + (v10 - v00) * fx
      const nx1 = v01 + (v11 - v01) * fx
      out[y * size + x] = nx0 + (nx1 - nx0) * fy
    }
  }
  return out
}

function fbmTile(size: number, seed: number, octaves: number[] = [4, 8, 16, 32, 64]): Float32Array {
  const out = new Float32Array(size * size)
  let amp = 0.5
  let sum = 0
  octaves.forEach((f, idx) => {
    const layer = tileableValueNoise(size, f, seed + idx * 131)
    for (let i = 0; i < out.length; i++) out[i] += layer[i] * amp
    sum += amp
    amp *= 0.5
  })
  for (let i = 0; i < out.length; i++) out[i] /= sum
  return out
}

function makeNormalFromHeight(height: Float32Array, size: number, strength: number): T.DataTexture {
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size
    const yp = (y + 1) % size
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size
      const xp = (x + 1) % size
      const dx = (height[y * size + xp] - height[y * size + xm]) * strength
      const dy = (height[yp * size + x] - height[ym * size + x]) * strength
      const nx = -dx
      const ny = -dy
      const nz = 1
      const len = Math.hypot(nx, ny, nz)
      const i = (y * size + x) * 4
      data[i] = Math.round(((nx / len) * 0.5 + 0.5) * 255)
      data[i + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255)
      data[i + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255)
      data[i + 3] = 255
    }
  }
  const tex = new T.DataTexture(data, size, size)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.colorSpace = T.NoColorSpace
  tex.generateMipmaps = true
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

function configureTexture(tex: T.Texture, srgb: boolean, repeatX = 1, repeatY = 1) {
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace
  tex.generateMipmaps = true
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

export type PBRSet = {
  map: T.Texture
  roughnessMap: T.Texture
  normalMap: T.Texture
  dispose: () => void
}

// Fine multi-octave asphalt with aggregate sparkle, tonal patches, subtle sealed cracks
// and controlled specular break-up roughness so dawn grazing light feels photographic.
export function createAsphaltSet(repeatX: number, repeatY: number, garageEpoxy = false): PBRSet {
  const size = 512
  const macro = fbmTile(size, garageEpoxy ? 901 : 401, [4, 8, 16])
  const mid = fbmTile(size, garageEpoxy ? 977 : 527, [16, 32, 64])
  const rand = rng(garageEpoxy ? 1207 : 773)
  const height = new Float32Array(size * size)
  const colorData = new Uint8Array(size * size * 4)
  const roughData = new Uint8Array(size * size * 4)

  // Slight organic tar crack paths for outdoor asphalt
  const crackMask = new Float32Array(size * size)
  if (!garageEpoxy) {
    for (let c = 0; c < 3; c++) {
      let cx = rand() * size
      let cy = rand() * size
      let ang = rand() * Math.PI * 2
      for (let step = 0; step < 260; step++) {
        ang += (rand() - 0.5) * 0.42
        cx = (cx + Math.cos(ang) * 1.4 + size) % size
        cy = (cy + Math.sin(ang) * 1.4 + size) % size
        const ix = Math.floor(cx)
        const iy = Math.floor(cy)
        for (let oy = -1; oy <= 1; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            const d = Math.hypot(ox, oy)
            const px = (ix + ox + size) % size
            const py = (iy + oy + size) % size
            const val = d === 0 ? 1 : 0.45
            if (val > crackMask[py * size + px]) crackMask[py * size + px] = val
          }
        }
      }
    }
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x
      const grain = rand()
      const spec = rand() > 0.965 ? 1 : 0
      const crack = crackMask[idx]
      let h = macro[idx] * 0.35 + mid[idx] * 0.4 + grain * 0.25 - crack * 0.35
      let lum: number
      let rough: number
      let r: number, g: number, b: number
      if (garageEpoxy) {
        // Sealed workshop concrete: smoother sheen with fine brushed aggregate & subtle joint seams
        const seam = x % 256 < 2 || y % 256 < 2 ? 1 : 0
        h = macro[idx] * 0.3 + mid[idx] * 0.25 + grain * 0.1 - seam * 0.45
        lum = 62 + macro[idx] * 18 + mid[idx] * 10 + (grain - 0.5) * 8 - seam * 22
        r = lum * 0.96
        g = lum * 1.0
        b = lum * 1.08
        rough = 104 + macro[idx] * 48 + mid[idx] * 28 + seam * 60
      } else {
        // Road asphalt: cool charcoal base with subtle warm silica flecks
        lum = 52 + macro[idx] * 20 + mid[idx] * 14 + (grain - 0.5) * 14 + spec * 18 - crack * 26
        r = lum * 0.97 + spec * 6
        g = lum * 1.0 + spec * 4
        b = lum * 1.08 + spec * 2
        // Tar cracks are slightly glossier; aggregate stays crisp matte-satin
        rough = crack > 0.5 ? 112 : 158 + macro[idx] * 42 + (mid[idx] - 0.5) * 32 - spec * 44
      }
      height[idx] = h
      const o = idx * 4
      colorData[o] = Math.max(0, Math.min(255, Math.round(r)))
      colorData[o + 1] = Math.max(0, Math.min(255, Math.round(g)))
      colorData[o + 2] = Math.max(0, Math.min(255, Math.round(b)))
      colorData[o + 3] = 255
      const rv = Math.max(0, Math.min(255, Math.round(rough)))
      roughData[o] = rv
      roughData[o + 1] = rv
      roughData[o + 2] = rv
      roughData[o + 3] = 255
    }
  }

  const map = configureTexture(new T.DataTexture(colorData, size, size), true, repeatX, repeatY)
  const roughnessMap = configureTexture(new T.DataTexture(roughData, size, size), false, repeatX, repeatY)
  const normalMap = configureTexture(
    makeNormalFromHeight(height, size, garageEpoxy ? 1.1 : 2.2),
    false,
    repeatX,
    repeatY,
  )
  return {
    map,
    roughnessMap,
    normalMap,
    dispose: () => {
      map.dispose()
      roughnessMap.dispose()
      normalMap.dispose()
    },
  }
}

// Stucco/plaster surface finish for stylized Pune concrete buildings (neutral white-grey
// base multiplied by instance vertex color so every building keeps its exact art-directed hue).
export function createPlasterMaps(repeat = 2) {
  const size = 256
  const macro = fbmTile(size, 313, [4, 8, 16])
  const fine = fbmTile(size, 617, [16, 32, 64])
  const rand = rng(881)
  const height = new Float32Array(size * size)
  const col = new Uint8Array(size * size * 4)
  const rough = new Uint8Array(size * size * 4)
  for (let i = 0; i < size * size; i++) {
    const h = macro[i] * 0.45 + fine[i] * 0.35 + rand() * 0.2
    height[i] = h
    const c = Math.max(200, Math.min(255, Math.round(226 + (h - 0.5) * 44)))
    const o = i * 4
    col[o] = c
    col[o + 1] = Math.min(255, c)
    col[o + 2] = Math.max(195, c - 2)
    col[o + 3] = 255
    const rv = Math.max(145, Math.min(242, Math.round(188 + (macro[i] - 0.5) * 56)))
    rough[o] = rough[o + 1] = rough[o + 2] = rv
    rough[o + 3] = 255
  }
  const map = configureTexture(new T.DataTexture(col, size, size), true, repeat, repeat)
  const normalMap = configureTexture(makeNormalFromHeight(height, size, 1.35), false, repeat, repeat)
  const roughnessMap = configureTexture(new T.DataTexture(rough, size, size), false, repeat, repeat)
  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose()
      normalMap.dispose()
      roughnessMap.dispose()
    },
  }
}

// Monocrystalline solar photovoltaic cell grid texture for the academy roof array.
export function createSolarPanelTexture() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 512
  const ctx = c.getContext('2d')!
  const grad = ctx.createLinearGradient(0, 0, 512, 512)
  grad.addColorStop(0, '#132842')
  grad.addColorStop(0.5, '#1d3c63')
  grad.addColorStop(1, '#12243b')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 512, 512)
  ctx.strokeStyle = 'rgba(182, 208, 232, 0.55)'
  ctx.lineWidth = 4
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath()
    ctx.moveTo(i * 128, 0)
    ctx.lineTo(i * 128, 512)
    ctx.stroke()
  }
  for (let j = 0; j <= 6; j++) {
    ctx.beginPath()
    ctx.moveTo(0, j * 85.3)
    ctx.lineTo(512, j * 85.3)
    ctx.stroke()
  }
  ctx.strokeStyle = 'rgba(205, 224, 240, 0.16)'
  ctx.lineWidth = 1.5
  for (let i = 0; i < 4; i++) {
    for (let b = 1; b <= 3; b++) {
      const x = i * 128 + b * 32
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, 512)
      ctx.stroke()
    }
  }
  ctx.strokeStyle = '#9aa8b8'
  ctx.lineWidth = 18
  ctx.strokeRect(9, 9, 494, 494)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

// Reusable canvas stencil decal texture (road arrows, parking bay numbers, hazard tape, posters).
export function createStencilTexture(
  kind: 'arrow-straight' | 'arrow-right' | 'bay' | 'slow-l' | 'hazard' | 'poster' | 'rto-notice' | 'oil' | 'tire-track' | 'speed-bump',
  label = '',
) {
  const c = document.createElement('canvas')
  if (kind === 'hazard' || kind === 'speed-bump') {
    c.width = 512
    c.height = 128
  } else if (kind === 'poster' || kind === 'rto-notice') {
    c.width = 512
    c.height = 384
  } else if (kind === 'tire-track') {
    c.width = 256
    c.height = 512
  } else {
    c.width = 256
    c.height = 256
  }
  const ctx = c.getContext('2d')!
  const w = c.width
  const h = c.height

  if (kind === 'arrow-straight' || kind === 'arrow-right') {
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = 'rgba(242, 234, 218, 0.72)'
    if (kind === 'arrow-straight') {
      ctx.beginPath()
      ctx.moveTo(w * 0.5, h * 0.08)
      ctx.lineTo(w * 0.78, h * 0.44)
      ctx.lineTo(w * 0.6, h * 0.44)
      ctx.lineTo(w * 0.6, h * 0.92)
      ctx.lineTo(w * 0.4, h * 0.92)
      ctx.lineTo(w * 0.4, h * 0.44)
      ctx.lineTo(w * 0.22, h * 0.44)
      ctx.closePath()
      ctx.fill()
    } else {
      ctx.beginPath()
      ctx.moveTo(w * 0.32, h * 0.92)
      ctx.lineTo(w * 0.32, h * 0.46)
      ctx.quadraticCurveTo(w * 0.32, h * 0.28, w * 0.54, h * 0.28)
      ctx.lineTo(w * 0.6, h * 0.28)
      ctx.lineTo(w * 0.6, h * 0.14)
      ctx.lineTo(w * 0.88, h * 0.36)
      ctx.lineTo(w * 0.6, h * 0.58)
      ctx.lineTo(w * 0.6, h * 0.44)
      ctx.lineTo(w * 0.54, h * 0.44)
      ctx.quadraticCurveTo(w * 0.48, h * 0.44, w * 0.48, h * 0.52)
      ctx.lineTo(w * 0.48, h * 0.92)
      ctx.closePath()
      ctx.fill()
    }
    // Subtle road-wear speckle punched out
    const rand = rng(kind === 'arrow-straight' ? 77 : 91)
    ctx.globalCompositeOperation = 'destination-out'
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = `rgba(0,0,0,${(rand() * 0.35).toFixed(2)})`
      ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 5, 2 + rand() * 4)
    }
    ctx.globalCompositeOperation = 'source-over'
  } else if (kind === 'bay') {
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = 'rgba(248, 238, 224, 0.78)'
    ctx.font = '800 112px "JetBrains Mono", Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label || 'P1', w / 2, h / 2)
  } else if (kind === 'slow-l') {
    ctx.clearRect(0, 0, w, h)
    ctx.strokeStyle = 'rgba(245, 165, 36, 0.78)'
    ctx.lineWidth = 10
    ctx.strokeRect(20, 20, w - 40, h - 40)
    ctx.fillStyle = 'rgba(245, 165, 36, 0.85)'
    ctx.font = '900 144px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label || 'L', w / 2, h / 2 + 8)
  } else if (kind === 'hazard' || kind === 'speed-bump') {
    ctx.fillStyle = kind === 'hazard' ? '#ffae27' : '#f4b038'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#181c23'
    const step = kind === 'hazard' ? 64 : 84
    for (let x = -h; x < w + h; x += step) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x + step * 0.5, 0)
      ctx.lineTo(x + step * 0.5 - h * 0.65, h)
      ctx.lineTo(x - h * 0.65, h)
      ctx.closePath()
      ctx.fill()
    }
  } else if (kind === 'oil') {
    ctx.clearRect(0, 0, w, h)
    const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 8, w * 0.5, h * 0.5, w * 0.46)
    g.addColorStop(0, 'rgba(10, 12, 16, 0.52)')
    g.addColorStop(0.55, 'rgba(14, 17, 22, 0.24)')
    g.addColorStop(1, 'rgba(14, 17, 22, 0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  } else if (kind === 'tire-track') {
    ctx.clearRect(0, 0, w, h)
    for (const cx of [0.24, 0.76]) {
      const g = ctx.createLinearGradient(w * (cx - 0.14), 0, w * (cx + 0.14), 0)
      g.addColorStop(0, 'rgba(18,20,24,0)')
      g.addColorStop(0.5, 'rgba(18,20,24,0.22)')
      g.addColorStop(1, 'rgba(18,20,24,0)')
      ctx.fillStyle = g
      ctx.fillRect(w * (cx - 0.14), 0, w * 0.28, h)
    }
  } else if (kind === 'poster') {
    // Original FirstGear Pune training road-signs wall poster inside workshop Bay 07
    ctx.fillStyle = '#f1eadc'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#18202c'
    ctx.fillRect(0, 0, w, 62)
    ctx.fillStyle = '#ffae27'
    ctx.font = '800 30px Arial, sans-serif'
    ctx.fillText('FIRSTGEAR · ROAD SIGNS', 26, 41)
    const signs = [
      ['#d63b2f', 'STOP', 92, 152, 'oct'],
      ['#ffae27', 'L', 256, 152, 'tri'],
      ['#26689b', 'P', 420, 152, 'sq'],
      ['#d63b2f', '30', 92, 290, 'cir'],
      ['#ffae27', '!', 256, 290, 'tri'],
      ['#2d9468', 'GO', 420, 290, 'cir'],
    ] as const
    signs.forEach(([col, txt, cx, cy, shape]) => {
      ctx.fillStyle = col
      if (shape === 'sq') {
        ctx.fillRect(cx - 46, cy - 46, 92, 92)
      } else if (shape === 'tri') {
        ctx.beginPath()
        ctx.moveTo(cx, cy - 52)
        ctx.lineTo(cx + 52, cy + 44)
        ctx.lineTo(cx - 52, cy + 44)
        ctx.closePath()
        ctx.fill()
      } else {
        ctx.beginPath()
        ctx.arc(cx, cy, 46, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.fillStyle = shape === 'tri' ? '#17191d' : '#fffdf4'
      ctx.font = '900 32px Arial, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(txt, cx, shape === 'tri' ? cy + 16 : cy + 2)
    })
  } else if (kind === 'rto-notice') {
    // Original civic RTO noticeboard styling (non-political, informational)
    ctx.fillStyle = '#202630'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#d2764e'
    ctx.fillRect(14, 14, w - 28, 52)
    ctx.fillStyle = '#fff9ee'
    ctx.font = '800 24px Arial, sans-serif'
    ctx.fillText('TEST TRACK · FORM GUIDE', 30, 48)
    const cards = [
      [26, 86, 140, 128, '#f0e8d8', 'FORM 2'],
      [186, 86, 140, 128, '#f6eedb', 'LL 30d'],
      [346, 86, 140, 128, '#efe4cd', 'SLOTS'],
      [26, 232, 220, 124, '#e6ddcc', 'PARALLEL PARK'],
      [266, 232, 220, 124, '#f5e7cb', 'HILL START'],
    ] as const
    cards.forEach(([x, y, cw, ch, bg, txt]) => {
      ctx.fillStyle = bg
      ctx.fillRect(x, y, cw, ch)
      ctx.fillStyle = '#2b323d'
      ctx.font = '800 18px Arial, sans-serif'
      ctx.fillText(txt, x + 14, y + 32)
      ctx.fillStyle = '#7e766b'
      for (let l = 0; l < 4; l++) ctx.fillRect(x + 14, y + 50 + l * 16, cw - 34 - (l % 2) * 28, 6)
    })
  }

  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  if (kind === 'hazard' || kind === 'tire-track' || kind === 'speed-bump') {
    tex.wrapS = tex.wrapT = T.RepeatWrapping
  }
  return tex
}

// Crisp automotive gauge dial cluster for the hero car cabin & scooter instrument pod
export function createDashboardTexture() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 160
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#0d1218'
  ctx.fillRect(0, 0, 512, 160)
  for (const [cx, label, val] of [
    [136, 'RPM', 0.32],
    [256, 'KM/H', 0.15],
    [376, 'FUEL', 0.72],
  ] as const) {
    ctx.strokeStyle = '#334252'
    ctx.lineWidth = 8
    ctx.beginPath()
    ctx.arc(cx, 92, 54, Math.PI * 0.78, Math.PI * 2.22)
    ctx.stroke()
    ctx.strokeStyle = '#f5a524'
    ctx.lineWidth = 8
    ctx.beginPath()
    ctx.arc(cx, 92, 54, Math.PI * 0.78, Math.PI * (0.78 + 1.44 * val))
    ctx.stroke()
    ctx.fillStyle = '#dfe8f0'
    ctx.font = '700 18px "JetBrains Mono", monospace'
    ctx.textAlign = 'center'
    ctx.fillText(label, cx, 128)
    const na = Math.PI * (0.78 + 1.44 * val)
    ctx.strokeStyle = '#ff6d3b'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(cx, 92)
    ctx.lineTo(cx + Math.cos(na) * 44, 92 + Math.sin(na) * 44)
    ctx.stroke()
  }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

// Soft radial dust / volumetric light-shaft gradient sprite
export function createSoftGlowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.28, 'rgba(255,255,255,0.52)')
  g.addColorStop(0.68, 'rgba(255,255,255,0.12)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(c)
}

// Soft tapered headlight beam cone alpha gradient
export function createBeamGradientTexture() {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 256
  const ctx = c.getContext('2d')!
  const lg = ctx.createLinearGradient(0, 0, 0, 256)
  lg.addColorStop(0, 'rgba(255,250,224,0.92)')
  lg.addColorStop(0.18, 'rgba(255,232,175,0.52)')
  lg.addColorStop(0.62, 'rgba(255,212,135,0.16)')
  lg.addColorStop(1, 'rgba(255,205,125,0)')
  ctx.fillStyle = lg
  ctx.fillRect(0, 0, 128, 256)
  // Soften left/right edges so no hard rectangle borders ever show
  ctx.globalCompositeOperation = 'destination-in'
  const side = ctx.createLinearGradient(0, 0, 128, 0)
  side.addColorStop(0, 'rgba(0,0,0,0)')
  side.addColorStop(0.24, 'rgba(0,0,0,0.85)')
  side.addColorStop(0.5, 'rgba(0,0,0,1)')
  side.addColorStop(0.76, 'rgba(0,0,0,0.85)')
  side.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = side
  ctx.fillRect(0, 0, 128, 256)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}
