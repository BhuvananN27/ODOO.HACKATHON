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

## 2026-12-20 Post-Admin-Tactile-Fix Build (`npm run build`, Vite v7.3.8)
- Build duration: **6.04s** (2,339 modules)
- Updated bundle outputs (`apps/web/dist/assets/`):
  - `Ops-BWhy3Ltn.css`: `87.68 kB` (`20.17 kB` gzip)
  - `Ops-CiEGhbFn.js`: `369.76 kB` (`100.72 kB` gzip)

## 2026-12-20 Post-Merge-Conflict Build (`npm run build`, Vite v7.3.8)
- Build duration: **6.18s** (2,354 modules)
- Updated bundle outputs (`apps/web/dist/assets/`):
  - `Ops-ByckA_-U.css`: `98.12 kB` (`22.48 kB` gzip)
  - `Ops-CFCPuW4z.js`: `377.89 kB` (`103.25 kB` gzip)
  - `index-BB-S7g8b.js`: `395.20 kB` (`133.79 kB` gzip)
- Test suite (`npm test`, Vitest v4.1.12): **4.46s** (7 files, **60/60 tests**)
  - `index-DkStgsM9.js`: `395.07 kB` (`133.56 kB` gzip) — unchanged
  - `Vehicle-DyACToob.js`: `1,006.09 kB` (`279.72 kB` gzip) — unchanged
  - `index-DaNYjCFP.js`: `395.07 kB` (`133.57 kB` gzip) — unchanged
  - `Vehicle-DKjvYuZ0.js`: `1,006.09 kB` (`279.72 kB` gzip) — unchanged
  - `index-FqMFpov2.js`: `395.07 kB` (`133.56 kB` gzip) — unchanged
  - `Vehicle-BIvQ17P-.js`: `1,006.09 kB` (`279.72 kB` gzip) — unchanged
  - `Ops-tOEazw27.js`: `91.23 kB` (`27.95 kB` gzip) — up from `63.48 kB` (`20.54 kB` gzip)
  - `index-B27II6qB.js`: `381.16 kB` (`129.24 kB` gzip) — unchanged
  - `Vehicle-ByZ9L3uY.js`: `1,000.27 kB` (`277.21 kB` gzip) — unchanged
- Test suite (`npm test`, Vitest v4.1.12): **5.02s** (`rules.test.ts` 20 ms, `instructor.test.ts` 1,756 ms, `app.test.ts` 2,929 ms)

## Mechanical course selector

The gate caches the static plate on an 800×800 canvas and recomputes the 168×168 enamel shading using cached view normals. No extra WebGL context, continuous idle loop or network texture. The existing tour has its own frame loop. A Chrome probe with WebGL disabled observed zero gate clears over 700 ms of idle time. Same-channel samples took 338 and 341 ms, cross-channel samples 572 and 568 ms. The recording used 140 Chrome compositor frames over 4.85 seconds before the closing hold. Capture rate is separate from render performance. Production build took 7.89 s and reported 138.61 kB gzip for entry JS. The existing 936.75 kB minified shared geometry chunk still triggers the Vite size warning. The review media is outside the public distribution.

## Local release checks from 6e2067b

Chrome public tour, single run per viewport. Widths 390, 768, 1366, 1440 and 1920 px yielded LCP of 904, 816, 664, 504 and 564 ms respectively. CLS stayed below 0.003. Resource transfer at the sample point was 783,940 bytes in fallback mode and 3,302,924 bytes with live 3D. The final Node 24 build retained a 936.75 kB geometry chunk warning. Production-mode empty school, 15 sequential browser reads of state, median 22 ms and max 211 ms including automation. No sustained load or mobile-network benchmark. See [audit](AUDIT.md).

## 2026-12-20 Instructor merge verification

Vite built 2,361 modules in 13.65 s. The operations stylesheet measured 183.35 kB (37.72 kB gzip). The existing 936.75 kB BufferGeometryUtils chunk still triggered the size warning.

## 2026-12-20 Instructor and wallet merge c1fb776

Vite built 2,361 modules in 13.60 s. Operations JS measured 440.83 kB (125.86 kB gzip). The existing geometry chunk warning remained at 936.75 kB.

## 2026-12-20 Wallet dialog merge b4f483c

Vite built 2,361 modules in 21.75 s. Operations JS measured 440.86 kB (125.86 kB gzip). The 936.75 kB geometry chunk still triggered the size warning.

## 2026-12-20 Quick Demo Access & Presentation Seed Build
- `npm run build` (`tsc --noEmit && vite build`, Vite `v7.3.8`, Node `v24.16.0`): **9.21s** (`2,370` modules transformed).
- Bundle outputs (`apps/web/dist/assets/`):
  - `index.html`: `1.11 kB` (`0.63 kB` gzip)
  - `index-CZ2FdbfY.css`: `29.29 kB` (`7.87 kB` gzip)
  - `Ops-l_BS64XF.css`: `196.94 kB` (`40.15 kB` gzip)
  - `index-BN2QHRro.js`: `410.73 kB` (`140.43 kB` gzip)
  - `Ops-B8Avcztk.js`: `442.79 kB` (`127.09 kB` gzip)
  - `BufferGeometryUtils-9Ubp9viD.js` (lazy Three.js/R3F chunk): `936.75 kB` (`254.30 kB` gzip)
- `npm test` (`vitest run`): **5.12s** (9 test files, **77/77 tests**).

## 2026-12-20 Post-Merge (`origin/main` `b8ed167`) Build
- `npm run build` (`tsc --noEmit && vite build`, Vite `v7.3.8`, Node `v24.16.0`): **6.80s** (`2,373` modules transformed).
  - `index-BuT96gan.css`: `33.27 kB` (`8.83 kB` gzip)
  - `Ops-BUMWfB_S.css`: `198.93 kB` (`40.41 kB` gzip)
  - `index-C7k4HeNd.js`: `413.20 kB` (`141.14 kB` gzip)
  - `Ops-DH2GDnpi.js`: `456.64 kB` (`130.72 kB` gzip)
  - `BufferGeometryUtils-elP9WLF9.js`: `936.75 kB` (`254.30 kB` gzip, pre-existing lazy Three.js/R3F warning)
- `npm test` (`vitest run`): **4.37s** (10 test files, **83/83 tests**).
