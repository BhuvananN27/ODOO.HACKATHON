import * as T from 'three'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { createSoftGlowTexture } from './Textures'

// A rich 360-degree studio + Pune dawn reflection stage baked into a PMREM cubemap.
// High-contrast sky ribbons, warm horizon glow, workshop strip lights and dark asphalt
// ground bounce give clearcoated enamel sweeping commercial highlights.
export function ReflectionStage({ envSize = 256 }: { envSize?: number }) {
  const { gl, scene } = useThree()
  useLayoutEffect(() => {
    const stage = new T.Scene()
    stage.background = new T.Color(0.32, 0.5, 0.85)
    const geometry = new T.BoxGeometry()
    const materials: T.MeshBasicMaterial[] = []
    function card(
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      r: number,
      g: number,
      b: number,
    ) {
      const material = new T.MeshBasicMaterial({ color: new T.Color(r, g, b) })
      const mesh = new T.Mesh(geometry, material)
      materials.push(material)
      mesh.position.set(x, y, z)
      mesh.scale.set(w, h, d)
      stage.add(mesh)
    }
    // Dark asphalt ground bounce (keeps lower car bodywork deep & grounded)
    card(0, -1.9, 0, 96, 0.1, 96, 0.055, 0.068, 0.095)
    // Warm golden-apricot dawn horizon band wrapping the sun azimuth
    card(-18, 2.2, 12, 0.4, 3.6, 36, 3.8, 2.3, 1.15)
    card(-14, 1.6, 18, 24, 2.6, 0.4, 3.2, 1.9, 0.95)
    // Cool opposite lavender-slate horizon fill
    card(18, 1.6, -12, 0.4, 3.8, 36, 0.55, 0.85, 1.35)
    // Workshop interior back wall & warm sodium ceiling strips
    card(0, 2, -10, 28, 8, 0.2, 0.045, 0.058, 0.092)
    card(0, 2.8, -9.7, 18, 0.36, 0.2, 13.5, 7.6, 3.2)
    for (let i = -2; i <= 2; i++) {
      card(i * 3.4, 1.3, -9.4, 3, 1.4, 0.1, 2.8, 1.65, 0.82)
      card(i * 4.2, 1.1, 12, 4.1, 4.8 + 2 * Math.cos(i), 0.25, 0.12, 0.18, 0.28)
      card(i * 4.2, 0.75, 11.8, 3, 0.8, 0.08, 0.6, 0.85, 1.25)
    }
    for (const side of [-1, 1]) {
      card(side * 10, 0.65, 0, 0.2, 4.8, 22, 0.06, 0.11, 0.18)
      for (let i = -2; i <= 2; i++)
        card(side * 9.5, 1.48, i * 3.4, 0.2, 2, 2.85, 1.25, 1.68, 2.25)
      card(side * 9, 3.4, 0, 0.15, 0.42, 17, 7.0, 9.2, 13.0)
    }
    // Crisp overhead automotive commercial softbox light ribbons for curved fenders
    card(-4, 5.2, 2, 1.4, 0.15, 15, 9.5, 11.5, 15.0)
    card(4.2, 5.2, 1.5, 1.1, 0.15, 12, 5.2, 7.4, 10.5)
    card(0, 5.0, -3.2, 9.5, 0.14, 0.48, 12.0, 6.6, 3.2)
    card(-6.5, 4.9, 8.2, 8.8, 0.95, 0.22, 13.0, 9.5, 5.8)

    const pmrem = new T.PMREMGenerator(gl)
    const target = pmrem.fromScene(stage, 0.015, 0.1, 80, { size: envSize })
    const previous = scene.environment
    scene.environment = target.texture
    geometry.dispose()
    materials.forEach((m) => m.dispose())
    pmrem.dispose()
    return () => {
      scene.environment = previous
      target.dispose()
    }
  }, [gl, scene, envSize])
  return null
}

// Workshop-specific enclosed reflection probe for the interactive Fleet Garage
export function GarageReflectionStage() {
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
    // Ceiling cool daylight + warm sodium workshop gantry tubes
    for (let i = -2; i <= 2; i++) {
      strip(i * 4.5, 6.5, 0, 0.55, 0.15, 22, 4.8, 5.6, 6.8)
    }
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

export function Sky({ linearOutput = true }: { linearOutput?: boolean }) {
  const uniforms = useMemo(
    () => ({
      day: { value: 0 },
      time: { value: 0 },
      linearOut: { value: linearOutput ? 1 : 0 },
    }),
    [],
  )
  uniforms.linearOut.value = linearOutput ? 1 : 0
  useFrame(({ clock, scene }) => {
    uniforms.day.value = scene.userData.day ?? 0
    uniforms.time.value = clock.elapsedTime * 0.008
  })
  return (
    <mesh renderOrder={-10}>
      <sphereGeometry args={[92, 40, 28]} />
      <shaderMaterial
        depthWrite={false}
        side={T.BackSide}
        uniforms={uniforms}
        vertexShader={`
          varying vec3 ray;
          void main() {
            ray = position;
            gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
          }`}
        fragmentShader={`
          varying vec3 ray;
          uniform float day, time, linearOut;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float noise(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
              mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x),
              f.y
            );
          }
          void main() {
            vec3 dir = normalize(ray);
            float h = max(0.0, dir.y);
            // Smooth 3-stage Pune dawn sky: indigo blue hour -> peach first light -> clear golden morning
            vec3 blueHorizon = vec3(0.32, 0.34, 0.50);
            vec3 firstHorizon = vec3(1.18, 0.66, 0.42);
            vec3 goldHorizon = vec3(1.12, 0.94, 0.72);
            vec3 horizon = mix(blueHorizon, firstHorizon, smoothstep(0.0, 0.48, day));
            horizon = mix(horizon, goldHorizon, smoothstep(0.45, 1.0, day));

            vec3 zenith = mix(vec3(0.025, 0.058, 0.145), vec3(0.14, 0.38, 0.78), day);
            vec3 sky = mix(horizon, zenith, smoothstep(0.0, 0.58, h));

            // Layered wispy dawn clouds catching warm golden undersides
            vec2 uv = dir.xz / (h + 0.075) * vec2(1.1, 1.9) + vec2(time, time * 0.25);
            float c1 = noise(uv) * 0.55 + noise(uv * 2.15) * 0.28 + noise(uv * 4.6) * 0.17;
            float cloudMask = smoothstep(0.46, 0.76, c1) * smoothstep(0.02, 0.18, h) * (1.0 - smoothstep(0.75, 0.98, h));
            vec3 cloudCol = mix(vec3(0.44, 0.42, 0.56), vec3(1.38, 1.04, 0.76), day);
            sky = mix(sky, cloudCol, cloudMask * 0.54);

            // Subtle fading stars near zenith during Blue Hour only
            float starFade = (1.0 - smoothstep(0.05, 0.45, day)) * smoothstep(0.28, 0.65, h);
            if (starFade > 0.01) {
              vec2 sg = floor(dir.xz / (h + 0.2) * 140.0);
              float s = step(0.9965, hash(sg));
              sky += vec3(0.85, 0.92, 1.0) * s * starFade * 0.45;
            }

            // Controlled solar disc & Mie scattering halo
            vec3 sunDir = normalize(vec3(-0.92, 0.22 + day * 0.48, 0.62));
            float sunDot = max(0.0, dot(dir, sunDir));
            sky += vec3(1.0, 0.62, 0.30) * pow(sunDot, 16.0) * (0.28 + day * 0.55);
            sky += vec3(1.0, 0.88, 0.68) * pow(sunDot, 180.0) * (0.35 + day * 0.95);

            gl_FragColor = vec4(sky, 1.0);
            if (linearOut < 0.5) {
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }
          }`}
      />
    </mesh>
  )
}

// Subtle distant Pune hill silhouettes (Vetal Tekdi / Sahyadri ridge feel) ringing the campus
export function HorizonHills() {
  const geo = useMemo(() => {
    const seg = 64
    const g = new T.CylinderGeometry(72, 76, 12, seg, 1, true)
    const pos = g.attributes.position as T.BufferAttribute
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) > 0) {
        const x = pos.getX(i)
        const z = pos.getZ(i)
        const a = Math.atan2(z, x)
        const ridge =
          4.2 +
          Math.sin(a * 3.0 + 0.8) * 3.1 +
          Math.cos(a * 7.0 - 0.5) * 1.6 +
          Math.sin(a * 13.0) * 0.8
        pos.setY(i, ridge)
      } else {
        pos.setY(i, -1.5)
      }
    }
    g.computeVertexNormals()
    return g
  }, [])
  useEffect(() => () => geo.dispose(), [geo])
  return (
    <mesh geometry={geo} position={[10, 0, 6]} renderOrder={-5}>
      <meshStandardMaterial color="#3c4b62" roughness={1} metalness={0} side={T.BackSide} />
    </mesh>
  )
}

// Soft floating warm dawn dust motes lazily drifting inside the Bay 07 doorway shaft
export function DawnMotes() {
  const count = 64
  const ref = useRef<T.Points>(null!)
  const tex = useMemo(() => createSoftGlowTexture(), [])
  const { positions, phases } = useMemo(() => {
    const pos = new Float32Array(count * 3)
    const ph = new Float32Array(count)
    let seed = 4219
    const rnd = () => {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (rnd() - 0.5) * 4.2
      pos[i * 3 + 1] = 0.45 + rnd() * 2.85
      pos[i * 3 + 2] = -4.8 + rnd() * 4.1
      ph[i] = rnd() * Math.PI * 2
    }
    return { positions: pos, phases: ph }
  }, [])
  const base = useMemo(() => positions.slice(), [positions])
  useEffect(() => () => tex.dispose(), [tex])
  useFrame(({ clock, scene }) => {
    const t = clock.elapsedTime
    const day = scene.userData.day ?? 0
    const attr = ref.current.geometry.attributes.position as T.BufferAttribute
    for (let i = 0; i < count; i++) {
      const p = phases[i]
      attr.setXYZ(
        i,
        base[i * 3] + Math.sin(t * 0.35 + p) * 0.14,
        base[i * 3 + 1] + Math.sin(t * 0.28 + p * 1.7) * 0.18,
        base[i * 3 + 2] + Math.cos(t * 0.22 + p * 0.9) * 0.12,
      )
    }
    attr.needsUpdate = true
    const mat = ref.current.material as T.PointsMaterial
    mat.opacity = 0.2 * (1 - T.MathUtils.smoothstep(day, 0.25, 0.68))
  })
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        map={tex}
        color="#ffcb72"
        size={0.072}
        transparent
        opacity={0.2}
        depthWrite={false}
        blending={T.AdditiveBlending}
        toneMapped={false}
      />
    </points>
  )
}
