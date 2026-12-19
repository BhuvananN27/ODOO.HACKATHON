# Visual and functional review

Original course list checked against rendered source. See REQUIREMENTS.md.

## 2026-12-19 Verification Results

### Automated Checks (Node v24.22.3)
- `npm run build` (`tsc --noEmit && vite build`): **PASSED** (0 TypeScript errors, 2,324 modules bundled in 6.93s).
  - Non-fatal chunk warning: `apps/web/dist/assets/Vehicle-DYg3GcuO.js` is `1,000.27 kB` (`277.21 kB` gzip) because Three.js/R3F/Drei are bundled in the lazy 3D chunk.
- `npm test` (`vitest run`): **PASSED** — 2 test files, **34/34 tests** in 2.74s:
  - `packages/shared/rules.test.ts`: 23/23 passed (18 ms)
  - `apps/api/app.test.ts`: 11/11 passed (1,306 ms)
- `npx tsx apps/web/src/ops/verify.mjs`: **PASSED** across viewports `1440`, `768`, and `390`:
  - Verified login, Day board, Enquiries, Learners, Licences, Instructors, Billing, Fines, Outbox, Audit, Fleet 3D garage + List fallback, breakdown reassignment, trial -> enrolment -> booking -> payment/receipt, Owner share/revoke/payroll, Learner practice test, Instructor assessment, and Parent handover.
  - Zero `pageerror`, zero HTTP `>= 400`, zero horizontal overflow (`scrollWidth <= viewportWidth`).

### Visual & Asset Checks
- Rendered and visually inspected `apps/web/public/{hero,car,scooter,road,school}.webp`.
- Fixed lamp post occlusion at `(4.6, 10.78)` and signpost pole clipping through `02 ENROLLED` in `apps/web/src/Campus.tsx`, then re-rendered and verified `car.webp`, `scooter.webp`, `road.webp`, and `school.webp`.
- Visually inspected responsive ops screenshots (`day1440-lo.png`, `day390-lo.png`, `Owner1440-lo.png`, `fleet1440-lo.png`).

### Dependency & Security Audit Note
- `npm audit --omit=dev --audit-level=moderate` reports 1 high advisory: `drizzle-orm <0.45.2` (`GHSA-gpj5-g38j-94v9`). Current `apps/api/store.ts` uses static schema identifiers only; upgrading requires a breaking major/minor bump (`0.45.4`), deferred intentionally.

## 2026-12-19 Fahad Instructor Section Review
- `npm run build` (`tsc --noEmit && vite build`): **PASSED** in `8.30s` (`2,326` modules).
- `npm test` (`vitest run`): **PASSED** — 3 test files, **39/39 tests** in `5.02s`:
  - `packages/shared/rules.test.ts`: 23/23 passed (20 ms)
  - `apps/api/instructor.test.ts`: 5/5 passed (1,756 ms)
  - `apps/api/app.test.ts`: 11/11 passed (2,929 ms)
- `npx tsx apps/web/src/ops/verify.mjs`: **PASSED** (`1440`, `768`, `390`) — including Instructor grading flow and Parent handover visibility.
- `npx tsx tmp/verify-instructor.mjs`: **PASSED** (`1440`, `390`) — verified all 4 Instructor tabs and live incident submission into Admin rescue queue.
- Visually inspected `shift-1440.png`, `shift-390.png`, `learners-1440.png`, `incidents-submitted-1440.png`, `payleave-1440.png`, and `assessment1440-lo.png`. Fixed mobile timeline label clipping (`6:3` at `390px`) and alert row spacing in `instructor.css`.
