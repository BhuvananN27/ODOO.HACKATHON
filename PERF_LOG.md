# Performance evidence

Targets in SPEC.md are goals. Record renderer and viewport with each measurement.

A · Playwright headless Chrome 1440 × 900, live opening frame sample via canvas data-perf, 20 fps / 51 calls / 476,486 triangles / DPR 1. Load on this machine varied substantially during installation.

B–E · 1600 × 1000 headless Chrome on this laptop, DPR 1, scene capture sampler. Course 43 calls / 124,074 triangles / 21–24 fps, scooter 26 / 107,496 / 27, bend 55 / 179,512 / 21, road 60 / 203,304 / 21, aerial 112 / 263,310 / 23. First movement had a 5 fps sample including idle/startup. Values reflect the last sampling interval during capture, not a sustained benchmark. Opening and garage use demand rendering. The sample interval includes idle frames and caps delta, so do not extrapolate to hardware targets.

F · Initial local production trace in Chrome using PerformanceObserver and Resource Timing. 390 phone still LCP 1,216 ms / CLS 0.00232 / 464,113 resource bytes. Live 1440 desktop on Intel UHD via D3D11 LCP 1,288 ms / CLS 0.00234 / 2,607,140 bytes. 768 tablet still 816 ms / 0.00180 / 464,113 bytes. Single cold local samples during capture, before final crop adjustments. No throttle, no field percentiles. The first tour harness stopped during tablet selection. See final metrics for the repeat.

## Final local production tour

Chrome · Windows · Intel UHD via ANGLE D3D11 for the live scene. PerformanceObserver at the opening screen and resource transfer bytes excluding the HTML document. One sample per viewport. Includes concurrent activity on this laptop. The test uses desktop Chrome viewport emulation. These are not measured on physical phones.

| Width | Path | LCP ms | CLS | Resource bytes |
| ---: | --- | ---: | ---: | ---: |
| 390 | phone still | 1024 | 0.00231 | 464428 |
| 1440 | live | 1224 | 0.00230 | 2607472 |
| 768 | tablet still | 652 | 0.00180 | 464428 |
| 1366 | reduced motion | 1116 | 0.00279 | 464428 |
| 1920 | WebGL disabled | 2828 | 0.00180 | 464428 |

1920 missed the 2.5 s LCP target in this run. Scene capture also missed 60 fps. No sustained FPS, INP, GPU memory or Lighthouse score is claimed. art/tour.mjs writes the raw readings to verification/after/metrics.json. Fourteen local WebPs total 1,975,382 bytes. Only the opening poster is preloaded. The 1.70 MB HDR is the biggest single live asset. Initial JS 129.99 kB gzip, operations 21.63 kB and optional shared vehicle/Three code 277.29 kB. Vite warns on the latter chunk at 1,000.47 kB minified. Prioritise profiling shadow cost and GPU texture use on the presentation laptop before expanding this scene.

Final npm build after calendar CSS polish · entry 130.00 kB gzip, Ops 21.62 kB, shared optional 3D 277.29 kB, 2,324 modules transformed. Vite build stage 50.65 seconds.
## 2026-12-19 Observed Measurements

### Production Build (`npm run build`, Vite v7.3.8)
- Build duration: **6.93s** (2,324 modules)
- Bundle outputs (`apps/web/dist/assets/`):
  - `index.html`: `0.76 kB` (`0.51 kB` gzip)
  - `index-CeGHdmFS.css`: `10.94 kB` (`3.54 kB` gzip)
  - `Ops-CTbkE7ib.css`: `11.35 kB` (`3.14 kB` gzip)
  - `index-BKgzipqx.js`: `381.16 kB` (`129.24 kB` gzip)
  - `Ops-CX4UczBn.js`: `63.48 kB` (`20.54 kB` gzip)
  - `World-CwoqUOTk.js`: `9.43 kB` (`4.55 kB` gzip)
  - `Fleet-ByW-YDuh.js`: `3.65 kB` (`2.01 kB` gzip)
  - `Vehicle-DYg3GcuO.js` (lazy Three.js/R3F/Drei chunk): `1,000.27 kB` (`277.21 kB` gzip)

### Test Suite (`npm test`, Vitest v4.1.12)
- Total duration: **2.74s** (`packages/shared/rules.test.ts` 18 ms; `apps/api/app.test.ts` 1,306 ms)

### Landing 3D Scene (`World.tsx`, Chrome Headless SwiftShader WebGL2, `1440x900`)
- Stage 0 (`p=0.000`): `51` draw calls, `476,486` triangles, adaptive DPR stepped `1 -> 0.8` (`0-5 fps` under software SwiftShader)
- Stage 1 Car (`p=0.245`): `42` draw calls, `446,236` triangles, DPR `1`
- Stage 1 Scooter (`p=0.245`): `26` draw calls, `429,826` triangles, DPR `1`
- Stage 2 Road (`p=0.485`): `56` draw calls, `499,640` triangles, DPR `1`
- Stage 3 School / RTO (`p=0.705`): `48` draw calls, `496,896` triangles, DPR `1`

### Landing WebP Fallback Stills (`apps/web/public/`, `1440x900`, quality 84)
- `hero.webp`: `148,394` bytes
- `car.webp`: `137,800` bytes
- `scooter.webp`: `167,066` bytes
- `road.webp`: `126,252` bytes
- `school.webp`: `148,960` bytes

## 2026-12-19 Post-Instructor Portal Build (`npm run build`, Vite v7.3.8)
- Build duration: **8.30s** (`2,326` modules)
- Updated `Ops` bundle outputs (`apps/web/dist/assets/`):
  - `Ops-Bi7d0JLQ.css`: `17.13 kB` (`4.15 kB` gzip) — up from `11.35 kB` (`3.14 kB` gzip)

## 2026-12-19 Post-Tactile UI & Leaflet Build (`npm run build`, Vite v7.3.8)
- Build duration: **6.53s** (2,339 modules; before final 1-line `right: 134px` CSS tweak)
- Bundle outputs (`apps/web/dist/assets/`):
  - `Ops-BmDwNJFf.css`: `73.21 kB` (`17.99 kB` gzip) — includes Leaflet stylesheet + shared tactile tokens
  - `Ops-BkCNBWMG.js`: `318.67 kB` (`90.51 kB` gzip) — includes `leaflet` `1.9.4`, `LiveRouteMap`, and `UserPortal` (lazy-loaded on `#/` desk routes only; landing bundle unaffected at `395.07 kB` / `133.56 kB` gzip)
  - `Vehicle-BnnZhZH2.js`: `1,006.09 kB` (`279.72 kB` gzip) — pre-existing lazy Three.js/R3F chunk warning

## 2026-12-19 Post-Dual-Theme Build (`npm run build`, Vite v7.3.8)
- Build duration: **5.93s** (2,339 modules)
- Updated `Ops` bundle outputs (`apps/web/dist/assets/`):
  - `Ops-DaB_YZNc.css`: `74.56 kB` (`18.08 kB` gzip)
  - `Ops-C9vt0bn3.js`: `324.72 kB` (`91.88 kB` gzip)

## 2026-12-20 Post-Learner Bento Build (`npm run build`, Vite v7.3.8)
- Build duration: **7.11s** (2,339 modules)
- Updated `Ops` bundle outputs (`apps/web/dist/assets/`):
  - `Ops--y7DM6Sx.css`: `79.06 kB` (`18.70 kB` gzip)
  - `Ops-q30aYikq.js`: `331.59 kB` (`93.60 kB` gzip)

## 2026-12-20 Post-Map-Token & Slot-Fix Build (`npm run build`, Vite v7.3.8)
- Build duration: **5.99s** (2,339 modules)
- Updated `Ops` bundle outputs (`apps/web/dist/assets/`):
  - `Ops-BaBfRgHd.css`: `79.27 kB` (`18.74 kB` gzip)
  - `Ops-Bx6_HlUs.js`: `331.61 kB` (`93.60 kB` gzip)

## 2026-12-20 Post-Learner-Redesign & Live-Map Build (`npm run build`, Vite v7.3.8)
- Build duration: **5.81s** (2,339 modules)
- Updated `Ops` bundle outputs (`apps/web/dist/assets/`):
  - `Ops-kz08qEn9.css`: `82.81 kB` (`19.34 kB` gzip)
  - `Ops-Bcd-TMaj.js`: `337.43 kB` (`95.44 kB` gzip)
  - `index-DapOZfe_.js`: `395.07 kB` (`133.56 kB` gzip) — unchanged
  - `Vehicle-BG3S70WG.js`: `1,006.09 kB` (`279.72 kB` gzip) — unchanged
- Test suite (`npm test`, Vitest v4.1.12): **4.20s** (6 files, **56/56 tests**)

## 2026-12-20 Post-Owner-Officer-Redesign Build (`npm run build`, Vite v7.3.8)
- Build duration: **5.83s** (2,339 modules)
- Updated bundle outputs (`apps/web/dist/assets/`):
  - `Ops-BWhy3Ltn.css`: `87.68 kB` (`20.17 kB` gzip)
  - `Ops-R9zq7IhB.js`: `369.24 kB` (`100.54 kB` gzip)
  - `index-DaNYjCFP.js`: `395.07 kB` (`133.57 kB` gzip) — unchanged
  - `Vehicle-DKjvYuZ0.js`: `1,006.09 kB` (`279.72 kB` gzip) — unchanged
  - `index-FqMFpov2.js`: `395.07 kB` (`133.56 kB` gzip) — unchanged
  - `Vehicle-BIvQ17P-.js`: `1,006.09 kB` (`279.72 kB` gzip) — unchanged
  - `Ops-tOEazw27.js`: `91.23 kB` (`27.95 kB` gzip) — up from `63.48 kB` (`20.54 kB` gzip)
  - `index-B27II6qB.js`: `381.16 kB` (`129.24 kB` gzip) — unchanged
  - `Vehicle-ByZ9L3uY.js`: `1,000.27 kB` (`277.21 kB` gzip) — unchanged
- Test suite (`npm test`, Vitest v4.1.12): **5.02s** (`rules.test.ts` 20 ms, `instructor.test.ts` 1,756 ms, `app.test.ts` 2,929 ms)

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
