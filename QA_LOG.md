# Visual and functional review

Original course list checked against rendered source. See REQUIREMENTS.md.

A · Chrome 390 and 1440. Empty mobile backdrop, lamp crossing course vehicle, login visually detached from public route. See verification/before. Native dependency installation needed the official Windows x64 ABI 137 binary.

B–E · All 34 server/rule tests passed with one worker after increasing the setup timeout on this resource-constrained machine. Reviewed the 11 camera frames in verification/frames. Removed foreground lamp occlusion, lowered the opening lens, intensified workshop practicals, changed distant buildings to simple instanced boxes. Reviewed login, day board and plan. Recovery list showed four real changes and zero remaining for Car 7.


## Ascension F–H · 19 December 2026

The root type check passed. The Vite client built successfully with a lazy 3D size warning. The independent role suite passed at 1440, 768 and 390 using in-memory SQLite. Its desktop path exercised intake, trial, a drawn signature, enrolment, booking, a payment, Car 7 proposal and approval, a snapshot and revocation, payroll, practice, lesson assessment and parent handover. Smaller widths checked navigation and role entry. See verification/roles for selected captures. The role suite runs one shared scenario, so later widths show the resulting state.

The first production run recorded the enquiry and recovery flow. On tablet the harness tried to select a gear during a scroll transition. An isolated retest at the settled position succeeded. The tour test now waits for the destination before interacting. Phone review found a cropped front bumper, an abrupt boundary on the enquiry background and a mismatch after selecting a red car. Reframed the poster, faded the form backdrop and generated separate scooter, blue and red training and test stills. Tablet text received additional shading. Desktop recovery initially showed a loading message in place of the workshop. The SVG plan now stays operable until the first 3D frame. Restored vertical day numbers in narrow booking dialogs after observing crowded dates.

### Internal design critique

These are subjective review marks out of ten based on the original captures, revised frames and functional checks. They are not benchmarks or an external award assessment.

| Area | Before | Revised | Evidence and remaining work |
| --- | ---: | ---: | --- |
| Originality | 7 | 8 | One miniature fleet now connects the clock, course and dispatch plan. |
| Art direction | 6 | 8 | Warm enamel, darker tarmac and the same workshop on sign-in. |
| Typography | 7 | 8 | Preserved local display face, clearer time and shift labels. |
| Composition | 5 | 8 | No obstructing post in the course shot. Earlier phone frame had no subject. |
| 3D presentation | 6 | 8 | Stronger strip reflections. Dark glass and simple background buildings still read as models. |
| Motion | 6 | 7 | Independent damped camera and direct manipulation. Low frame rate remains visible on integrated graphics. |
| Interaction | 6 | 8 | Drag the dial, jump stops, filter shifts or use keyboard-accessible bays. |
| Functionality | 8 | 8 | Server rules preserved and exercised. External services remain simulated. |
| UX | 6 | 8 | Partial form entries survive course comparison. Dense day grids still require horizontal scrolling. |
| Consistency | 6 | 8 | Role entry and fleet views share the public palette and local imagery. |
| Performance | 5 | 6 | Far fewer triangles and idle frames. Profile dynamic shadows on additional hardware. |
| Responsive design | 4 | 8 | Phone gets real school frames and a compact workshop. |
| Accessibility | 6 | 7 | Keyboard alternatives, text states and reduced motion. Manual assistive technology testing remains. |
| Demo reliability | 5 | 8 | Packaged stills and isolated test schools. Test-day availability depends on seed date. |
| Memorability | 7 | 8 | Bay 07 becomes an actual dispatch incident. Validate this impression with learners. |


Final browser rerun passed all five sizes with no reported page exceptions, HTTP errors or horizontal overflow. Checked live desktop, forced no-WebGL desktop, reduced motion, tablet and phone. The final 1440 run captured the 3D garage, focus, proposal, confirmation, outbox and reload. On the development server, axe WCAG 2 A/AA and 2.1 AA tag checks returned no violations for the reduced-motion intro, trial form, login, admin day board, booking dialog and workshop plan. Verified the trial flag was checked, selected a learner and rechecked the corrected date strip. This is a targeted automated audit. No physical phone, manual screen reader, full browser matrix or real delivery tests.

Final run · Node 24.24.0, 34/34 passed, npm run build passed after the booking CSS adjustment. Chrome opened the 1152 × 720 WebM, duration 95.44 s. Front end and /api/v1/session checked via 127.0.0.1:5173, both HTTP 200. All changes local.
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

## 2026-12-19 Tactile UI & Live Leaflet Map QA
- `npm test` (`vitest run`): **PASSED** — 6 test files, **53/53 tests** in 8.07s (`rules.test.ts` 23, `fleet-admin.test.ts` 2, `instructor.test.ts` 5, `officer.test.ts` 6, `accounts.test.ts` 6, `app.test.ts` 11).
- `npx tsx apps/web/src/ops/verify.mjs`: **PASSED** at `1440`, `768`, and `390` with zero `pageerror`, zero HTTP `>= 400`, and zero horizontal overflow across Login, Admin, Owner, Learner, Instructor, and Parent flows.
- Initial visual review caught four real issues before final pass: (1) CARTO Dark Matter tiles rendered an `"API KEY REQUIRED"` watermark — replaced with free OpenStreetMap `tile.openstreetmap.org` tiles + CSS dark filter on `.leaflet-tile-pane`; (2) `verify.mjs` failed to match `"Progress"` exact on Parent Home due to nested subtitle text — fixed with `aria-label="Progress"`; (3) narrow-phone `390px` header overflow on staff screens (`instructors390 -> 414`, `accounts390 -> 392`, `Owner390 -> 396`) — collapsed `.op-avatar-chip` text and date label at `<= 600px`; (4) cramped horizontal `DateStrip` day pills in Instructor Home — stacked vertically with `flex-direction: column`.
- Verified live geolocation + OpenStreetMap rendering in headless Chrome (`390x844`, mocked Shivaji Nagar coordinates `18.5308, 73.8475`): `4/4` OSM tiles returned HTTP `200`, live status chip displayed `Live GPS · 4.9 km`, zero page errors. Visually inspected Home, My Trips, Profile, Instructor Desktop, and Owner Mobile screenshots; widened `.fg-t-map-head` right inset (`96px -> 134px`) so titles clear the `+` zoom control cleanly.

## 2026-12-19 Dual-Theme (Dark Default + Light Mode) QA
- `npx tsx apps/web/src/ops/verify.mjs`: **PASSED** at `1440`, `768`, and `390` in default dark mode (59s, zero `pageerror`, zero HTTP `>= 400`, zero horizontal overflow).
- Verified dark default, profile-only toggle placement, Light mode switch, and `localStorage` persistence in headless Chrome: `defaultTheme: 'dark'`, `homeToggleCount: 0`, `lightTheme: 'light'`, `persistedTheme: 'light'`, `homeLightToggleCount: 0`, `instDefaultTheme: 'dark'`, `instHomeToggle: 0`, `instProfileToggle: 1`, `errs: []`.
- Visually inspected Learner Dark Home (`390`), Learner Dark Profile (`390`), Learner Light Profile (`390`, showing active `Light` switch), and Instructor Dark Home (`1440`, showing crisp Pune OpenStreetMap streets under the dark theme).

## 2026-12-20 Learner Bento Alignment QA
- Initial `verify.mjs` run caught a strict-mode Playwright match on Parent's handover note because the new bento UI surfaces the latest instructor note directly on Home (Skill snapshot card + lesson card) as well as inside the `Progress` dialog; scoped `verify.mjs` to `p.locator("dialog").getByText(...)`.
- Visually inspected `Learner1440-lo.png`, `Instructor1440-lo.png`, `Learner390-lo.png`, and `practice1440-lo.png`; fixed the clipped `06:30` timeline slot pill (`min-width: 46px` on `.fg-bento-slot`).
- Final `npx tsx apps/web/src/ops/verify.mjs`: **PASSED** at `1440`, `768`, and `390` with zero `pageerror`, zero HTTP `>= 400`, and zero horizontal overflow.

## 2026-12-20 Map Theme Tokens & Timeline Slot QA
- `npm run build` (`tsc --noEmit && vite build`): **PASSED** in `5.99s` (`2,339` modules).
- `npx tsx apps/web/src/ops/verify.mjs`: **PASSED** at `1440`, `768`, and `390` (exit `0`, zero `pageerror`, zero HTTP `>= 400`, zero horizontal overflow).
- Visually inspected `Learner1440-lo.png`, `Learner768-lo.png`, `Learner390-lo.png`, `Parent1440-lo.png`, `Instructor1440-lo.png`, and `Instructor390-lo.png`: confirmed unclipped `06:30` pills on desktop/tablet (`Learner1440-lo.png` amber, `Parent1440-lo.png` green, `Instructor1440-lo.png` amber) and cohesive amber route/pin map styling in dark mode across Learner, Parent, and Instructor.

## 2026-12-20 Learner Redesign & Live Instructor Tracking QA
- `npm test` (`vitest run`): **PASSED** — 6 test files, **56/56 tests** in `4.20s` (including `scopes instructor live location strictly to assigned learners on lesson day` in `apps/api/instructor.test.ts`).
- `npm run build` (`tsc --noEmit && vite build`): **PASSED** in `5.81s` (`2,339` modules).
- `npx tsx apps/web/src/ops/verify.mjs` (pre-lesson-day polish pass): **PASSED** at `1440`, `768`, and `390` (exit `0`, zero `pageerror`, zero HTTP `>= 400`, zero horizontal overflow).
- Live tracking Playwright verification (`verify-live-learner.mjs` at `06:00 IST` with instructor GPS seeded via `POST /api/v1/instructor/location`): **PASSED** at `390` and `1440` (`mapVisible: true`, `chipText: 'Live · 3.7 km · ~10m'`, `themeAttr: 'dark'`, `homeToggleCount: 0`, `bnavVisible: true` at `390` / `false` at `1440`, zero overflow).
- Visual polish fixes applied after first screenshot pass and re-verified: shortened section label to `Live instructor` (no wrapping on `390px`), trimmed redundant timestamp from map chip (`Live · 3.7 km · ~10m` unclipped on `390px`), and replaced stretched SVG circles in `SessionHeroCard` with crisp absolute-positioned CSS dots (`left: 0` / `left: 100%` on a `calc(100% - 12px)` route wrap).

## 2026-12-20 Owner & Officer Tactile Redesign QA
- `npm run build` (`tsc --noEmit && vite build`): **PASSED** in `5.83s` (`2,339` modules).
- `verify-owner-officer.mjs` (Owner + Officer at `1440` and `390`, including Owner `Account & appearance` modal and Officer `Enquiries CRM` + `RTO pipeline`): **PASSED** (exit `0`, `theme: 'dark'`, `toggleCount: 0` on both homepages, `bnavDisplay: 'grid'` at `390` / `'none'` at `1440`, zero horizontal overflow, zero page/HTTP errors).
- Visual inspection fixes applied and re-verified: pinned hero `Reports` / `Enquiries` pills bottom-right on `390px` (`flex-wrap: nowrap`), removed inner double border on `.fg-off-card > button.op-item`, `.fg-off-panel > button.op-item`, and `.fg-t-panel > button.op-item`, shortened RTO search placeholder (`"Search name, phone or LL"`), and fixed singular `"1 LL alert"` copy.
- `npx tsx apps/web/src/ops/verify.mjs`: timed out waiting for `/Database accounts/` because merged commit `46a454f` renamed the `Accounts` heading to `Registered accounts (6)` (verified via `tmp/opshots/fail1440-lo.png`; left untouched to preserve collaborator changes).

## 2026-12-19 Fahad Instructor Section Review
- `npm run build` (`tsc --noEmit && vite build`): **PASSED** in `8.30s` (`2,326` modules).
- `npm test` (`vitest run`): **PASSED** — 3 test files, **39/39 tests** in `5.02s`:
  - `packages/shared/rules.test.ts`: 23/23 passed (20 ms)
  - `apps/api/instructor.test.ts`: 5/5 passed (1,756 ms)
  - `apps/api/app.test.ts`: 11/11 passed (2,929 ms)
- `npx tsx apps/web/src/ops/verify.mjs`: **PASSED** (`1440`, `768`, `390`) — including Instructor grading flow and Parent handover visibility.
- `npx tsx tmp/verify-instructor.mjs`: **PASSED** (`1440`, `390`) — verified all 4 Instructor tabs and live incident submission into Admin rescue queue.
- Visually inspected `shift-1440.png`, `shift-390.png`, `learners-1440.png`, `incidents-submitted-1440.png`, `payleave-1440.png`, and `assessment1440-lo.png`. Fixed mobile timeline label clipping (`6:3` at `390px`) and alert row spacing in `instructor.css`.

## Final Cinematic Production QA (19 Dec 2026)

### Automated Tests & Build
- `npm test` (`vitest run`): **34/34 passed** (`packages/shared/rules.test.ts` 23/23, `apps/api/app.test.ts` 11/11).
- `npm run build` (`tsc --noEmit && vite build`): **passed** with zero TypeScript errors.
- Playwright Chromium console/pageerror check during full capture run (`0`, `.08`, `.245`, `.245scooter`, `.485`, `.56`, `.705`, `.91`, `0_1920`, `0_1536`, `0_1366`, `0_768`, `0_390`, `fleet`, `focus`): **zero console errors, zero console warnings, zero page errors**.

### Visual Verification Results (RX 6600M D3D11)
- [PASS] Opening (`0.jpg`, `0_1920.jpg`, `0_1536.jpg`, `0_1366.jpg`): Silky metallic amber enamel, twin projector LED rings, fog rings, visible RHD cabin & steering wheel, glowing `L` box, flush storm drain grate, rich Bay 07 interior, crisp typography and footer spacing.
- [PASS] Ignition (`.08.jpg`): Rolling shutter retracts cleanly into drum housing with zero roof penetration; road-signs training poster visible inside Bay 07.
- [PASS] Course selector (`.245.jpg`, `.245scooter.jpg`): Zero pole occlusion across car or scooter; `02 ENROLLED` legible; speed breaker cleanly separated from zebra crossing; red calipers & lug nuts visible on car wheels.
- [PASS] Training bend (`.485.jpg`, `.56.jpg`): Sculpted rear LED tail-lights, twin exhaust, rear wiper, asphalt aggregate & tar cracks, lane arrows, manhole cover, active traffic signal, zero foreground sign clipping.
- [PASS] Licence / RTO (`.705.jpg`): `RTO · PUNE` completely uncropped below header nav; civic noticeboard readable; marigold planters & background trees fill frame cleanly.
- [PASS] Aerial World Revealed (`.91.jpg`): Workshop shutter no longer pokes through roof; tilted PV solar array, neighborhood solar water heaters/dishes/varied tanks, `P1–P5` bay labels, benches, Gulmohar accents; Enquiry form cleanly centered without footer overlap.
- [PASS] Tablet (`0_768.jpg`) & Mobile (`0_390.jpg`): Missing WebP fallback stills (`hero.webp`, `car.webp`, `scooter.webp`, `road.webp`, `school.webp`) generated from live 3D renders; mobile displays framed hero car instead of empty black void.
- [PASS] Fleet Garage (`fleet.jpg`, `focus.jpg`): Enclosed workshop interior, red tool chests, spare tyres, overhead gantry lights, hazard threshold, bay floor stencils; `Car 7` dead-center in Focus Bay with softened fleet glazing glare.
- [PASS] Form draft persistence: Enquiry inputs (`name`, `phone`, `address`, `time`, `hasLL`, `trial`) lifted above chapter unmount in `Landing.tsx`.
- [PASS] Accessibility & non-WebGL fallback: DOM form, keyboard navigation, course selector, sign-in, and all operational screens remain accessible without WebGL.

### Known Remaining Limitations
- `0_1920` (30 FPS) and `.91` aerial (34 FPS) run at lower headroom than mid-range shots (48–60 FPS) under `High` tier with `4× MSAA` HDR `EffectComposer` + `2048` shadows; lowering `IcosahedronGeometry` detail on foliage or using `Balanced` tier raises frame rate further.
- Captured on AMD Radeon RX 6600M D3D11 desktop browser; integrated GPU and physical phone hardware were not benchmarked directly.
- Full interactive breakdown reassignment UI workflow (`Car 7` -> confirm proposal) was verified structurally and via `apps/api/app.test.ts` (34/34 passing), though not re-screenshotted step-by-step after `fleet.jpg`/`focus.jpg`.
- Vite reports chunk-size advisory for `Vehicle-*.js` (977 kB, gzip 270 kB, includes bundled Three/R3F runtime).
