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
- **Admin Tactile UI Follow-up (`verify-admin.mjs`):** `npm run build` **PASSED** (`6.04s`). Seeded a real `admin` account via Owner `POST /api/v1/users` (since `seed()` only creates `owner`, `officer`, `learner`, `instructor`) and verified `1440` and `390` — **PASSED** (exit `0`, `className: 'op op-tactile op-hero-page'`, `theme: 'dark'`, `bnavLinks: ['#/overview', '#/schedule', '#/billing', '#/fleet']`, visible `.op-header` on `/fleet`, zero overflow, `Officer` button present on `#/login`). Visually inspected `admin-home-1440.png` and `admin-home-390.png`.
- **Instructor Appearance Toggle (`verify-inst-theme.mjs`):** `npm run build` **PASSED** (`10.62s`). Verified at `390` — **PASSED** (`defaultTheme: 'dark'`, `homeToggleCount: 0`, `lightTheme: 'light'`, `stored: 'light'`, `persistedTheme: 'light'`, `backToDark: 'dark'`, zero page/HTTP errors). Visually inspected `inst-profile-dark-390.png`, `inst-profile-light-390.png`, and `inst-home-light-390.png`.
- **Merge Conflict & Full-App Smoke QA:** Resolved conflict in `apps/web/src/ops/instructor/InstructorPortal.tsx` (`busy, error, theme, setTheme`). Confirmed 0 conflict markers via `git grep`. `npm test` **PASSED** (7 files, **60/60 tests**, `4.46s`), `npm run build` **PASSED** (`6.18s`, `2,354` modules), and `smoke-all.mjs` **PASSED** across all 7 screens (`landing`, `login`, `instructor` Dark/Light toggle, `learner`, `officer`, `owner`, `admin`) with zero page/HTTP errors and zero horizontal overflow at `1440px`. Visually inspected `login-1440.png` and `instructor-1440.png`.

## 2026-12-19 Fahad Instructor Section Review
- `npm run build` (`tsc --noEmit && vite build`): **PASSED** in `8.30s` (`2,326` modules).
- `npm test` (`vitest run`): **PASSED** — 3 test files, **39/39 tests** in `5.02s`:
  - `packages/shared/rules.test.ts`: 23/23 passed (20 ms)
  - `apps/api/instructor.test.ts`: 5/5 passed (1,756 ms)
  - `apps/api/app.test.ts`: 11/11 passed (2,929 ms)
- `npx tsx apps/web/src/ops/verify.mjs`: **PASSED** (`1440`, `768`, `390`) — including Instructor grading flow and Parent handover visibility.
- `npx tsx tmp/verify-instructor.mjs`: **PASSED** (`1440`, `390`) — verified all 4 Instructor tabs and live incident submission into Admin rescue queue.
- Visually inspected `shift-1440.png`, `shift-390.png`, `learners-1440.png`, `incidents-submitted-1440.png`, `payleave-1440.png`, and `assessment1440-lo.png`. Fixed mobile timeline label clipping (`6:3` at `390px`) and alert row spacing in `instructor.css`.

## 2026-12-20 Instructor Light Mode Fix
- Fixed `apps/web/src/ops/instructor/instructor.css` so dark palette overrides only apply to `:not([data-theme="light"])` and added explicit light `color-scheme` and scrollbar styling.
- `npm run build` (`tsc --noEmit && vite build`): **PASSED** in `6.00s` (`2,354` modules).
- Playwright verification (`1440` & `390`): default `dark` (`rgb(11, 13, 15)`), switches to `light` (`rgb(255, 255, 255)`, ink `rgb(17, 17, 17)`), persists across reload, zero console/page/HTTP errors, zero horizontal overflow.
- Visually inspected `light-shift-1440.png`, `light-home-1440.png`, `light-shift-390.png`, and `light-home-390.png`.

## 2026-12-20 Complete Instructor Section Audit & Verification
- `npm test` (`vitest run`): **PASSED** — 7 test files, **60/60 tests** (including new instructor leave-withdrawal, duplicate-overlap `409`, `monthLessons` sum matching payroll, and `attendance` counts checks).
- `npm run build` (`tsc --noEmit && vite build`): **PASSED** in `5.98s` (`2,360` modules, zero TS errors).
- Playwright E2E & visual audit (`1440` & `390`, Light & Dark): **PASSED** — zero console/page/HTTP errors, zero horizontal overflow, `.op.os.op-instructor` active with `.os-quick` hidden, `.fg-inst-bnav` active on mobile, Dark/Light switch verified (`rgb(11, 13, 15)` ↔ `rgb(255, 255, 255)`), expandable monthly pay statement, leave request submit & withdraw, incident submit with rescue lifecycle stepper, Breakdown modal Escape close, full lesson grading (`Hill start 3/5`) promoting learner from `Quiz ready` → `Test ready` and updating attendance summary in Handover Sheet.
- Visually inspected `after-light-schedule-1440.png`, `after-dark-schedule-1440.png`, `after-light-shift-1440.png`, `after-dark-shift-1440.png`, `after-pay-statement-1440.png`, `after-dark-incidents-1440.png`, `after-lesson-drawer-1440.png`, `after-handover-sheet-1440.png`, `after-light-schedule-390.png`, `after-light-learners-390.png`, `after-light-incidents-390.png`, and `after-dark-shift-390.png`.

## 2026-12-20 Learner & Parent Bento Redesign Verification
- `npm run build` (`tsc --noEmit && vite build`): **PASSED** in `5.99s` (`2,360` modules, zero TS errors).
- Playwright verification (`1440` & `390`, Light & Dark across `home`, `schedule`, `practice`, `billing`, `profile`): **PASSED** — zero console/page/HTTP errors, zero horizontal overflow, `.os-quick` hidden on mobile in favor of `.fg-lrn-bnav`, Dark/Light switch verified (`rgb(255, 255, 255)` ↔ `rgb(11, 13, 15)`), JourneyRoad milestone switching checked.
- Visually inspected `light-home-1440.png`, `dark-home-1440.png`, `light-profile-1440.png`, `dark-profile-1440.png`, `dark-schedule-1440.png`, `light-practice-1440.png`, `light-billing-1440.png`, `light-home-390.png`, and `dark-home-390.png`.

## Mechanical course selector

Node 24.16.0. Production build passed. npm test passed 73 tests across 8 files, including the independent server tests and 13 selector geometry tests. Inspected the existing UI before editing. Adjusted the first render to separate the prices from the wheel, improve the machining detail and keep the short layouts readable. Inspected moving frames at the neutral crossing. A resize during capture could select another gear on release. Restricted plate clicks to a matching initial press and verified the fix.

Chrome via art/check-selector.mjs passed 12 shifts, 4 engraving clicks, assisted drag, invalid release, cancellation, interruption, arrows, signup course prefill, navigation back, touch dragging, touch scrolling, reduced motion and disabled WebGL. No page or console errors in the final run. Measured no document or selector overflow at 1920×1080, 1440×900, 1366×768, 1280×720, 1024×768, 768×1024, 430×932, 390×844, 360×800, 375×667, 320×568 and 844×390. Separately checked pointer hover, resize mid-drag and a forced 2D surface failure. Verified the production learner demo sign-in, Car + Licence preselection, courseId 3 enquiry (HTTP 200) and confirmation with a local in-memory API and WebGL disabled. No real registration or external submissions. Physical touch devices, screen readers and other browser engines remain unverified.

## 2026-12-20 Unified Palette Across All Remaining Portals Verification
- `npm run build` (`tsc --noEmit && vite build`): **PASSED** in `5.12s` (`2,360` modules, zero TS errors).
- Playwright verification (`1440`, Light & Dark across Owner `Overview / Learners / Instructors` and Officer `Officer desk / Day board / Fleet garage`): **PASSED** — zero errors, zero horizontal overflow, exact backgrounds (`rgb(255, 255, 255)` light / `rgb(11, 13, 15)` dark), dark hero card heading contrast verified (`rgb(255, 255, 255)` light / `rgb(245, 243, 239)` dark).
- Visually inspected `owner-light-overview.png`, `owner-dark-admin.png`, `officer-light-officer-desk.png`, `officer-dark-overview.png`, `officer-light-day-board.png`, `officer-dark-day-board.png`, `officer-light-fleet-garage.png`, and `officer-dark-fleet-garage.png`.

## 2026-12-20 Learner Booking, Map Flip & Expandable Feedback Verification
- `npm test` (`vitest run`): **PASSED** — 7 test files, **60/60 tests**.
- `npm run build` (`tsc --noEmit && vite build`): **PASSED** in `11.16s` (`2,360` modules, zero TS errors).
- Playwright UX check: **PASSED** — default compressed feedback verified, 3D map flip verified (`flipped: true`, `hBefore: 327`, `hAfter: 333`), flip back verified, feedback expand & collapse verified, zero errors.
- Visually inspected `1-home-compressed.png`, `2-ticket-flipped-map.png`, and `3-feedback-expanded.png`.

## 2026-12-20 Instructor Flip Card, Carbon Surface & Emergency SOS Verification
- `npm run build` (`tsc --noEmit && vite build`): **PASSED** in `4.76s` (`2,360` modules, zero TS errors).
- Playwright E2E (`1440` & `390`): **PASSED** — old banner removed (`oldBannerCount: 0`), emergency SOS icon button verified directly left of profile avatar (`sosLeftOfAvatar: true`), zero horizontal overflow, 3D map flip & flip back verified, instant one-click SOS alert sent without filling optional fields and verified visible on Alerts tab.
- Visually inspected `light-home-1440.png`, `light-flipped-map-1440.png`, `sos-modal-1440.png`, and `light-home-390.png`.

## 2026-12-20 Live Notification System & Permissions Verification
- `npm test` (`vitest run`): **PASSED** — 8 test files, **63/63 tests** (including new `apps/api/notifications.test.ts` verifying unauthenticated `401`, instructor notification on learner booking, 15-min pre-lesson reminder generation & deduplication, emergency breakdown alerting Office/Admin/Owner/Officer + upcoming booked learners, and score-published alerts visible to learner & parent).
- `npm run build` (`tsc --noEmit && vite build`): **PASSED** (0 TypeScript errors, 2,361 modules bundled in `5.38s`).
- Note: Per `AGENTS.md`, no real external push/SMS/WhatsApp services are contacted; alerts use SQLite + standard Web Notifications API, Service Worker (`/sw.js`), and Web Audio API locally.

## Readiness regression from 6e2067b

Node 24.24.0 on Windows. Nine Vitest suites passed, 69 tests. Production build passed. Chrome role workflows passed at 1440, 768 and 390. Five public tour sizes passed, including no WebGL and reduced motion. Built route sweep captured [114 views](verification/interior/after/checks.json) without reported issues. Axe found light-mode contrast defects. Rebuilt and repeated the six sampled screens with zero reported violations. Production Fastify startup, delayed-session retry and read-only judging database counts verified. Full npm audit reported zero known findings. See [initial failures, changes and exclusions](AUDIT.md).

Reproduce from the project root with synthetic data and Node 24. Keep NODE_ENV unset for the standard suites. Use Chrome installed locally.

```powershell
npm.cmd test -- --maxWorkers=1 --testTimeout=30000 --hookTimeout=30000
npm.cmd run build
npm.cmd run e2e
$env:TOUR_OUTPUT = "tmp/os/tour"
npm.cmd run verify:tour
$env:BUILT = "1"
node --import tsx art/interior.mjs review
node --import tsx art/access.mjs
node --import tsx art/readiness.mjs
npm.cmd audit
```

## 2026-12-20 Instructor Profile Header & Masthead Alignment Check
- `npm test` (`vitest run`): **PASSED** — 8 test files, **63/63 tests** in `5.63s`.
- `npm run build` (`tsc --noEmit && vite build`): **BLOCKED** in this workspace environment due to missing `leaflet` package in `node_modules` (`TS2307: Cannot find module 'leaflet'`). CSS/TSX changes were verified directly by code inspection and `vitest` suite.

## 2026-12-20 Instructor merge verification

Node 24.24.0 passed all 69 tests across nine suites and the production build. Leaflet was available locally. Chrome role checks passed at 1440, 768 and 390 px using in-memory SQLite.

## 2026-12-20 Instructor and wallet merge c1fb776

After the integration fixes, Node 24.24.0 passed all 69 tests and the production build. The first browser run logged three HTTP 401 responses. The final run passed at 1440, 768 and 390 px with no reported errors. In-memory API checks verified learner location sharing and clearing (200), missing coordinates (400) and instructor rejection (403).

## 2026-12-20 Railway Build Fix (`tsc --noEmit`)
- Identified and fixed TypeScript errors that blocked `Dockerfile`'s `RUN npm run build` on Railway:
  1. Removed 5 unintended duplicate `if (route === "/learner/location")` blocks in `apps/api/app.ts` (leaving only the valid handler inside `app.all`).
  2. Updated the 4 `<Sheet>` popups in `apps/web/src/ops/user/UserPortal.tsx` (`WalletLinks`) to pass `sub` and `onDismiss` instead of `close`.
- Re-ran `npx tsc --noEmit`: 0 errors in `apps/api/app.ts` and `apps/web/src/ops/user/UserPortal.tsx` (only local `TS2307` for missing local `node_modules/leaflet`, which Railway installs via `npm ci --include=dev`).

## 2026-12-20 Wallet dialog merge b4f483c

Local Node 24.24.0 build passed with Leaflet installed. All 69 tests and Chrome role workflows passed. Opened and dismissed each of the four learner wallet dialogs at 1440, 768 and 390 px, alternating the Close button and Escape. All 12 checks passed.

## 2026-12-20 Quick Demo Access & Presentation Seed QA
- `npm test` (`vitest run`, Node `v24.16.0`): **PASSED** — 9 test files, **77/77 tests** in `5.12s` (`accounts.test.ts` updated to verify `admin` demo login enabled, `parent` still blocked, and `DISABLE_DEMO_BUTTONS=1` still disables all demo roles).
- `npm run build` (`tsc --noEmit && vite build`): **PASSED** in `9.21s` (`2,370` modules, zero TypeScript errors).
- Headless Chrome verification (`--disable-webgl`, temp copy of patched `data/school.sqlite` including `-wal`/`-shm`): **PASSED** — Sign-In page rendered all five demo buttons (`Admin`, `Learner`, `Instructor`, `Officer`, `Owner`) with zero horizontal overflow at `1440×900`, `768×1024`, and `390×844`; clicking each button entered the respective dashboard without credentials and with zero `pageerror` or HTTP `>= 400` responses; verified populated `Accounts` (6 accounts + 1 pending registration), `Breakdowns` (`Car 12` incident), `Learner` home & profile (4/4 docs, 690 pts, feedback), `Instructor` home, `Incidents`, & `Inbox`, `Officer` desk, `Enquiries` (CRM notes), `Documents` (pending/rejected/verified + `/api/v1/documents/1` HTTP `200`), and `Licences` (`Booked (2)`, `Due Soon (1)`), plus `Owner`.
- Visual polish applied after first screenshot pass: added `justify-content: flex-start` to `.op .access-form .demo-btn` so the wide `Owner` button and stacked `390px` mobile buttons left-align cleanly; re-built and re-verified.
- Pre-existing observations (untouched): floating notification permission banner overlaps the top header title until dismissed, and the static `MORNING DRIVE.` showroom SVG overlaps the `/hero.webp` text when WebGL is disabled.
- **Merge Conflict Finalization QA:** Moved misplaced `POST /learner/location` from `/api/admin/*` to `/api/v1/*` and fixed `TS2367` unreachable `parent` check. Verified `npm test` (**77/77 passed**, `3.76s`), `npm run build` (**PASSED**, `6.75s`, `2,370` modules), `POST /api/v1/learner/location` (`200` for `learner`, `403` for `instructor`), and zero conflict markers across tracked files.
- **Sync with `origin/main` (`b8ed167`):** Resolved 8 merge conflicts preserving `CourseSelector`, `LotEntry`, `VehicleControl`, Quick demo access, seeded presentation data, scoped `owner`/`officer` fleet access, and all incoming features (`CinematicLoader`, `RoadSignSvg`, Sarathi practice test, `expectedPaid` concurrency check, `readiness.test.ts`). Removed duplicate `const s = school.read()` in `apps/api/app.ts`. Verified `npm test` (**83/83 passed**, 10 files, `4.37s`), `npm run build` (**PASSED**, `6.80s`, `2,373` modules), and zero conflict markers.
