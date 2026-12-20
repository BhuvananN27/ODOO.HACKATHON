# Performance evidence

Targets in SPEC.md are goals. Record renderer and viewport with each measurement.

## Final Cinematic Production Pass (19 Dec 2026)

Hardware / Renderer reported by WebGL2 debug info:
- `ANGLE (AMD, AMD Radeon RX 6600M (0x000073FF) Direct3D11 vs_5_0 ps_5_0, D3D11)`
- Quality tier: `high` (`dpr: [1, 1.5]` — captured at `dpr: 1`, `PCFShadowMap 2048×2048`, `HalfFloatType` `EffectComposer` with `4× MSAA`, `UnrealBloomPass`, `GradePass`, `OutputPass`).
- Draw calls and triangles recorded directly across the `RenderPass` (including shadow pass) via `Composer.tsx` before `OutputPass`.

| Shot | Viewport | Progress | FPS | Draw Calls | Triangles | Notes |
| --- | --- | --- | ---: | ---: | ---: | --- |
| `0` (Hero garage) | 1440 × 900 | `0.000` | 50 | 194 | 814,073 | Opening Bay 07 + motes + headlights |
| `.08` (Ignition) | 1440 × 900 | `0.078` | 40 | 193 | 788,227 | Shutter mid-open |
| `.245` (Course car) | 1440 × 900 | `0.245` | 57 | 184 | 804,247 | Academy entrance |
| `.245scooter` (Course scooter) | 1440 × 900 | `0.245` | 53 | 147 | 735,159 | Scooter active |
| `.485` (Training bend) | 1440 × 900 | `0.479` | 48 | 192 | 834,623 | Junction + signal |
| `.56` (Turn exit) | 1440 × 900 | `0.557` | 57 | 190 | 837,775 | Zero pole occlusion |
| `.705` (RTO Pune) | 1440 × 900 | `0.705` | 53 | 195 | 869,999 | Uncropped RTO signage |
| `.91` (Aerial diorama) | 1440 × 900 | `0.904` | 34 | 293 | 944,237 | Entire campus + neighborhood visible |
| `0_1920` | 1920 × 1080 | `0.000` | 30 | 195 | 814,075 | 1080p HDR composer + 4× MSAA |
| `0_1536` | 1536 × 864 | `0.000` | 48 | 195 | 814,075 | Laptop native resolution |
| `0_1366` | 1366 × 768 | `0.000` | 59 | 195 | 814,075 | Standard laptop |
| `0_768` | 768 × 1024 | `0.000` | 60 | 194 | 812,347 | Tablet portrait |

## Production Bundle (`npm run build`)
- `tsc --noEmit && vite build`: exited 0 in `9.04s` (2,341 modules).
- Key chunks: `index.js` 383.62 kB (gzip 130.09 kB), `World.js` 45.54 kB (gzip 15.13 kB), `Fleet.js` 5.72 kB (gzip 2.87 kB), `Ops.js` 70.47 kB (gzip 22.91 kB), `Vehicle.js` 977.10 kB (gzip 270.28 kB, shared R3F/Three chunk).
- Note: `0_1920` and `.91` can gain extra headroom on `high` tier by lowering botanical puff geometry subdivision (`IcosahedronGeometry(1, 2)` → `IcosahedronGeometry(1, 1)`), or switching the footer quality menu to `Balanced` / `Lite` on integrated GPUs.
