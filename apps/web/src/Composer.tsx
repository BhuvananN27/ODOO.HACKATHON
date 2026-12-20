import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as T from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'

// Subtle filmic split-tone color grade + soft vignette + anti-banding dither.
// Keeps UI crisp (HTML sits above the canvas) and never blurs geometry or text.
const CinematicGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVignette: { value: 0.16 },
    uDay: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uVignette;
    uniform float uDay;
    varying vec2 vUv;
    float fgDither(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    }
    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = max(vec3(0.0), texel.rgb);
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      // Gentle cool-shadow / warm-highlight filmic split-tone in linear space
      vec3 shadowTint = mix(vec3(0.95, 0.985, 1.045), vec3(0.97, 0.99, 1.025), uDay);
      vec3 highTint = mix(vec3(1.03, 1.0, 0.95), vec3(1.04, 1.01, 0.96), uDay);
      col *= mix(shadowTint, highTint, smoothstep(0.08, 0.65, lum));
      // Delicate radial vignette focusing attention on the hero vehicle & workshop
      vec2 centered = (vUv - vec2(0.54, 0.5)) * vec2(1.05, 1.15);
      float vig = 1.0 - smoothstep(0.45, 1.28, length(centered)) * uVignette;
      col *= vig;
      // Subtle dither to eliminate 8-bit sky gradient banding
      col += fgDither(gl_FragCoord.xy) * 0.0012;
      gl_FragColor = vec4(col, texel.a);
    }
  `,
}

export default function Composer({ bloom = true }: { bloom?: boolean }) {
  const { gl, scene, camera, size } = useThree()

  const pipeline = useMemo(() => {
    const rt = new T.WebGLRenderTarget(
      Math.max(1, size.width),
      Math.max(1, size.height),
      { type: T.HalfFloatType, samples: 4 },
    )
    const composer = new EffectComposer(gl, rt)
    const renderPass = new RenderPass(scene, camera)
    composer.addPass(renderPass)

    let bloomPass: UnrealBloomPass | null = null
    if (bloom) {
      // High threshold so ONLY emissive HDR headlights, sodium fixtures & signals bloom cleanly
      bloomPass = new UnrealBloomPass(
        new T.Vector2(Math.max(1, size.width), Math.max(1, size.height)),
        0.19,
        0.46,
        1.08,
      )
      composer.addPass(bloomPass)
    }

    const gradePass = new ShaderPass(CinematicGradeShader)
    composer.addPass(gradePass)

    const outputPass = new OutputPass()
    composer.addPass(outputPass)

    return { composer, bloomPass, gradePass, rt }
  }, [gl, scene, camera, bloom])

  useEffect(() => {
    const dpr = gl.getPixelRatio()
    pipeline.composer.setPixelRatio(dpr)
    pipeline.composer.setSize(size.width, size.height)
    pipeline.bloomPass?.resolution.set(size.width * dpr, size.height * dpr)
  }, [pipeline, gl, size.width, size.height])

  useEffect(() => {
    return () => {
      pipeline.composer.dispose()
      pipeline.rt.dispose()
    }
  }, [pipeline])

  useFrame(() => {
    const prevAutoReset = gl.info.autoReset
    gl.info.autoReset = false
    gl.info.reset()
    pipeline.gradePass.uniforms.uDay.value = scene.userData.day ?? 0
    pipeline.composer.render()
    scene.userData.calls = gl.info.render.calls
    scene.userData.triangles = gl.info.render.triangles
    gl.info.autoReset = prevAutoReset
  }, 1)

  return null
}
