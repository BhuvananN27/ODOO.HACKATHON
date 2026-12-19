# Performance evidence

Targets in SPEC.md are goals. Record renderer and viewport with each measurement.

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
  - `Ops-tOEazw27.js`: `91.23 kB` (`27.95 kB` gzip) — up from `63.48 kB` (`20.54 kB` gzip)
  - `index-B27II6qB.js`: `381.16 kB` (`129.24 kB` gzip) — unchanged
  - `Vehicle-ByZ9L3uY.js`: `1,000.27 kB` (`277.21 kB` gzip) — unchanged
- Test suite (`npm test`, Vitest v4.1.12): **5.02s** (`rules.test.ts` 20 ms, `instructor.test.ts` 1,756 ms, `app.test.ts` 2,929 ms)
