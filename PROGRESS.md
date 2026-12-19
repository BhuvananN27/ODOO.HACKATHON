# Handoff
M0 started 19 Dec 2026, 12:18 IST. All 47 pages read. PDF.js extracted the four files under references. V3 and functional baseline preserved in SPEC.md and REQUIREMENTS.md. Work tracks share a contract in apps/api/contract.md. No public deployment.

Ascension A · Baseline 7267230 tagged ascension-baseline. Matching workspace on C drive. Read tracked spec and all project notes. Additional reference pack absent. Next, render corrected cameras and export stills.

Ascension B–E · Eight local WebPs generated from the live scene, camera and material pass reviewed, demand-driven rendering wired, timeline and form retention implemented. New dispatch filters, workshop plan, report totals and proposal highlighting wired to the same API. Next, verify production with art/tour.mjs, inspect the evidence and refine crops.

Ascension F–G · Passed five-role browser suite, generated isolated recording, adjusted tablet and phone framing, ensured all gears retain their vehicles and made bay selection available during 3D startup. Next, complete the final tour check and verify the last booking-dialog adjustment.

Ascension H · Final npm test -- --maxWorkers=1 passed 34/34 and npm run build passed. Tour checked at five widths. Chrome decoded the 95.44 s backup at 1152 × 720. Frontend and session proxy returned HTTP 200. Next action for judging is to open http://127.0.0.1:5173/ and follow DEMO.md. For further engineering, profile the live scene on the presentation machine and repeat accessibility checks with a screen reader.
## 2026-12-19 Upgrades & Integration Pass
- **Environment:** Installed Node.js `v24.22.3` (`npm 11.19.1`) and ran `npm ci` at workspace root.
- **Backend hardening (`apps/api/`):**
  - Replaced index-based array lookups (`rows[id - 1]`) with `.find(...)` in `apps/api/actions.ts` and `apps/api/views.ts` so non-contiguous IDs cannot mis-index or throw.
  - Added security response headers (`x-content-type-options: nosniff`, `x-frame-options: DENY`, `referrer-policy: same-origin`) and `GET /api/v1/health` in `apps/api/app.ts`.
- **Frontend fixes (`apps/web/src/`):**
  - Fixed `"undefined"` search string concatenation in `apps/web/src/ops/People.tsx` and `apps/web/src/ops/Money.tsx`, and guarded `llTest` date checks in `People.tsx`.
  - Replaced blocking `window.alert` on >3 MB document uploads in `People.tsx` with inline `<Warning>` feedback.
  - Fixed stage-1 lamp occlusion (`(4.6, 10.78)` -> `(4.6, 6.6)`) and milestone signpost pole height (`2.54` -> `2.11`) in `apps/web/src/Campus.tsx` so poles do not bisect `02 ENROLLED` or the hero vehicle.
- **Missing static stills & docs:**
  - Rendered `hero.webp`, `car.webp`, `scooter.webp`, `road.webp`, and `school.webp` into `apps/web/public/` from the live Three.js/R3F scene (`apps/web/public/` fallback for non-WebGL / mobile paths).
  - Created root `README.md` with setup, demo credentials, and local-only scope notes.
- **Verification:** `npm run build` (`tsc --noEmit && vite build`), `npm test` (34/34 tests), and `npx tsx apps/web/src/ops/verify.mjs` (`1440`, `768`, `390` viewports) all passed after final edits.

## 2026-12-19 Fahad — Conflict-Free Instructor Section Upgrade
- **Backend isolation (`apps/api/instructor.ts`, minimal 2-point mount in `apps/api/app.ts`, optional types in `apps/api/data.ts`):**
  - `GET /api/v1/instructor/dashboard` (KPIs, 5-stage curriculum mapping, skill handovers, earnings matching owner `/payroll`, scoped PII stripping for unscheduled learners).
  - `POST /api/v1/instructor/incidents` (one-tap breakdown/safety/delay alerts into `incidents` + Admin `outbox` rescue queue; leaves `POST /vehicles/:id/breakdown` restricted to Admin/Owner `403` for instructors).
  - `POST /api/v1/instructor/incidents/:id/acknowledge` (Admin/Owner rescue acknowledgement).
  - `POST /api/v1/instructor/lessons/:id/cancel` (instructor cancel enforcing `<3h` late penalty vs `>=3h` free balance preservation, plus paid-invoice guard).
  - `POST /api/v1/instructor/leave-request` (date validation + conflict preview against scheduled lessons + Office alert).
- **Frontend isolation (`apps/web/src/ops/instructor/InstructorPortal.tsx`, `instructor.css`, role-gated in `Ops.tsx`):**
  - 4 dedicated tabs for `instructor` role only (no changes to Aryan's landing/3D, Fajil's Admin/Garage/Money, or Bhuvana's Learner/Parent/Auth): **My shift** (KPIs + 06:00–20:00 timeline + handover cards + 5-stage assessment drawer with quick-note chips, inline absent confirm, `<3h` cancel, and one-tap incident trigger), **Learners & skills** (skill-bar matrix, weak-skill focus tags, RTO-ready badge, handover history sheet), **Incidents**, and **Pay & leave**.
- **Verification:** `npm run build` (`8.30s`), `npm test` (`39/39` tests across 3 files), `npx tsx apps/web/src/ops/verify.mjs` (`1440`, `768`, `390`), and `npx tsx tmp/verify-instructor.mjs` (`1440`, `390`) all passed with zero errors or overflows.

## 2026-12-19 Tactile Homepage, Profile & Live Leaflet Map Upgrade
- **Dependency:** Installed `leaflet` `1.9.4` (BSD-2-Clause) and `@types/leaflet` (MIT) at root; recorded licence and OpenStreetMap attribution in `ASSETS.md`.
- **Shared tactile theme & live map (`apps/web/src/ops/tactile.css`, `apps/web/src/ops/LiveRouteMap.tsx`):**
  - Built a non-WebGL interactive Leaflet route map using free OpenStreetMap street tiles (`tile.openstreetmap.org`) with a CSS dark-theme filter on `.leaflet-tile-pane` only, browser geolocation (`navigator.geolocation`) with graceful Pune Academy fallback (`18.5074, 73.8077`), Pune locality lookup, Haversine distance chip (`Live GPS · X.X km`), curved dashed orange route polyline, zoom/locate controls, and bottom-right white pill CTA button.
  - Added shared greeting hero, orange-ringed top-right profile avatar, orange CTA banner, 2-column light/dark KPI cards, soft trip cards, dark summary profile card, settings rows, and mobile-only floating bottom quick nav.
- **User portal (`apps/web/src/ops/user/UserPortal.tsx`, mounted in `Ops.tsx`):**
  - Delivered matching `Home` (greeting + rightmost-top avatar + `Today's trip` live map + orange `Book a ride` / `View rides` banner + `Current lesson` & `Practice score` split cards + accessible `Progress` shortcut), `My Trips` (`All` / `This Month` / `Done` / `Canceled` pills), `Practice`, `Invoices`, and `Profile` views for `learner` and `parent` roles.
- **Instructor portal (`apps/web/src/ops/instructor/InstructorPortal.tsx`, `instructor.css`):**
  - Replaced the static SVG route placeholder with `LiveRouteMap` under `Today's trip`, renamed the orange banner to `Manage ride`, updated the left KPI card to `Rides taken today` (with scheduled-today subtitle), stacked `DateStrip` day pills cleanly, and switched `.op-header` hiding to accessible `sr-only` clipping.
- **Staff top-right profile chip (`apps/web/src/ops/Ops.tsx`, `tactile.css`):**
  - Added a compact top-right orange initials avatar chip in `.op-header` for `admin`, `owner`, and `officer` roles (collapsing cleanly to a circular badge on narrow phones `<= 600px`).
- **Verification:** `npm run build` (`tsc --noEmit && vite build`), `npm test` (`53/53` across 6 files), `npx tsx apps/web/src/ops/verify.mjs` (`1440`, `768`, `390`), and live GPS + OpenStreetMap tile verification (`4` tiles HTTP `200`, `Live GPS · 4.9 km`, zero page/HTTP errors) all passed; adjusted `.fg-t-map-head` right inset (`96px -> 134px`) afterwards and re-ran `npm run build`.

## 2026-12-19 Default Dark Mode & Profile Appearance Toggle
- **Default Dark Theme (`apps/web/src/ops/tactile.css`, `apps/web/src/ops/instructor/instructor.css`):**
  - Refactored shared tactile and instructor styles to `--t-*` CSS custom properties with the original FirstGear dark palette (`#0b0c0e` asphalt / `#111317` surfaces / `#f3f0e8` paper / `#f5a524` sodium amber) as the default (`data-theme="dark"`).
  - Preserved the white / stone / matte-black / vibrant-orange tactile theme under `data-theme="light"`.
- **Profile-Only Toggle (`apps/web/src/ops/elements.tsx`, `Ops.tsx`, `UserPortal.tsx`, `InstructorPortal.tsx`):**
  - Added `theme` / `setTheme` to `Desk` context persisted in `localStorage` under `fg-theme` (default `"dark"`).
  - Added an **Appearance** (`Dark` | `Light`) segmented switch strictly inside the **Profile** views (`UserPortal` `profile` and `InstructorPortal` `shift`) — zero theme toggle on either homepage.
- **Verification:** `npm run build` (`5.93s`, `2,339` modules), `npx tsx apps/web/src/ops/verify.mjs` (`1440`, `768`, `390` — zero errors/overflows), and headless Chrome theme-switch check (`defaultTheme: 'dark'`, `homeToggleCount: 0`, `lightTheme: 'light'`, `persistedTheme: 'light'`, `instDefaultTheme: 'dark'`, `instHomeToggle: 0`, `instProfileToggle: 1`, `errs: []`) all passed.

## 2026-12-20 Learner & Parent Bento Alignment (Instructor Layout, Existing Theme)
- **Shared bento primitives (`apps/web/src/ops/tactile.css`):** Added `.fg-bento-timeline`, `.fg-bento-card`, `.fg-bento-skillbars`, `.fg-bento-badges`, `.fg-bento-handover`, `.fg-bento-actions`, `.fg-bento-split`, and `.fg-bento-tri` powered strictly by existing `--t-*` colour tokens so the Learner/Parent colour theme stays unchanged in both Dark (default) and Light modes.
- **Learner/Parent portal (`apps/web/src/ops/user/UserPortal.tsx`):**
  - **Home:** Kept greeting + top-right avatar + `Today's trip` live Leaflet map + `Book a ride` / `View rides` banner + `Current lesson` & `Practice score` split KPIs on the left; added Instructor-style `DateStrip`, `06:00–20:00` day timeline bar (with clickable lesson slots and IST now marker), filter pill tabs + date picker, and a **Skill & handover snapshot** bento card on the right (with exact `Progress` button). Added full-width rich day-agenda ride cards (`Lesson X/Y`, pick-up/woman-instructor/RTO pills, inline handover note box, rounded action buttons), `Upcoming` section, and a 3-column quick shortcut strip.
  - **My Trips:** Switched to the same Instructor-style rich rounded ride cards.
  - **Practice:** Upgraded to a 2-column bento split combining `Quiz` with a full **Driving skills** bar matrix (average score, `Needs focus` pills) and **Recent attempts**.
  - Replaced remaining hardcoded inline accent/chevron hex colours with `var(--t-accent-hi)`, `var(--t-accent-pill-ink)`, and `var(--t-subtle)`.
- **Verification:** `npm run build` (`7.11s`, `2,339` modules) and `npx tsx apps/web/src/ops/verify.mjs` (`1440`, `768`, `390`, exit `0`) passed; scoped Parent handover assertion inside `dialog` (`verify.mjs`).

## 2026-12-20 Learner/Instructor Theme Parity & Timeline Slot Fix
- **Map accent parity (`apps/web/src/ops/LiveRouteMap.tsx`, `apps/web/src/ops/tactile.css`):** Replaced hardcoded `#ff6b00` / `#ff9c54` / `rgb(255 107 0 / ...)` map route, pin badge, pin label, and map tool hover colours with theme tokens (`--t-accent`, `--t-accent-hi`, `--t-amber-pill-border`), adding `.fg-route-line` on the Leaflet polyline so dark mode uses its exact amber accent (`#f5a524` / `#ffb84d`) while light mode keeps `#ff6b00`.
- **Timeline slot clipping fix (`apps/web/src/ops/tactile.css`, `apps/web/src/ops/instructor/instructor.css`):** `.op button { min-width: 0 }` in `ops.css` had higher specificity `(0,1,1)` than `.fg-bento-slot` `(0,1,0)`, clipping `06:30` to `6:3` on `1440px`. Applied `min-width: 54px !important; padding: 0 5px !important;` (desktop/tablet) and kept `min-width: 14px !important;` on narrow phones (`<= 560px`).
- **Verification:** `npm run build` (`5.99s`, `2,339` modules) and `npx tsx apps/web/src/ops/verify.mjs` (`1440`, `768`, `390`, exit `0`) passed; visually verified `Learner1440-lo.png`, `Learner768-lo.png`, `Learner390-lo.png`, `Parent1440-lo.png`, `Instructor1440-lo.png`, and `Instructor390-lo.png`.

## 2026-12-20 Learner Dashboard Redesign & Live Lesson-Day Instructor Map
- **Live Instructor Location API (`apps/api/data.ts`, `apps/api/instructor.ts`, `apps/api/app.ts`):**
  - Added `instructorLocations?: InstructorLocation[]` on `School` (lazily initialized, zero DB migration break).
  - Added `GET/POST /api/v1/instructor/location` (instructor or staff only; validates `lat`/`lng` bounds when `sharing: true` and clears coords on `sharing: false`).
  - Added `GET /api/v1/learner/instructor-location` strictly scoped to the owning learner/parent (or staff), returning live coordinates **only** when the lesson is scheduled for `c.today` (`trackingAllowed: false, live: null` on other days or for non-active lessons; `403` for another learner's lesson).
- **Server tests (`apps/api/instructor.test.ts`):** Added RBAC, validation, same-day visibility, cross-learner `403`, future-day privacy, and stop-sharing tests (`npm test`: **56/56 passed** across 6 files).
- **Leaflet Live Tracking (`apps/web/src/ops/LiveRouteMap.tsx`, `apps/web/src/ops/instructor/InstructorPortal.tsx`, `apps/web/src/ops/tactile.css`):**
  - Added pulsing instructor marker (`.fg-pin-inst`), `Live · X.X km · ~Ym` ETA chip (with updated IST time in tooltip), and an opt-in `Share GPS` / `Live GPS on` toggle on Instructor Home (`watchPosition` throttled to 10s, clears on stop/unmount).
- **Learner & Parent Dashboard (`apps/web/src/ops/user/UserPortal.tsx`, `apps/web/src/ops/tactile.css`):**
  - Preserved exact dark amber theme (`#0b0c0e` bg, `#111317`/`#1a1d22` surfaces, `#f5a524` accent; Profile-only `Appearance` toggle) and mobile-only floating bottom quick bar (`Home`, `Rides`, `+`, `Practice`/`Invoices`, `Profile`).
  - Implemented requested flow: **Greeting + ringed top-right profile avatar** → **Current session card** (reference grid, radial amber glow, `MapPin` badge, non-stretched circular route endpoints, dashed curve, `Confirm` pill) that **automatically switches to the live Leaflet instructor location map on lesson day** (with a compact `Live map` / `Session card` toggle pill) → **full-width amber `Book a ride` banner** → **2-column split KPIs (`Current lesson` | `★ Points`)** computed transparently (`100 pts/ride + 10 pts/quiz answer`) → `DateStrip`, timeline, skills/points/handover panel, ride cards, and updated `Profile` summary (`Points earned`, `Lessons left`, `Balance due`).
- **Verification:** `npm run build` (`5.81s`, `2,339` modules), `npx tsx apps/web/src/ops/verify.mjs` (`1440`, `768`, `390`, exit `0`), and `verify-live-learner.mjs` (lesson-day `06:00 IST` with seeded instructor GPS + session-card toggle + `Profile` at `390`/`1440`, exit `0`) all passed and were visually inspected.

## 2026-12-20 Owner & Officer Tactile Bento Redesign
- **Shared Shell & Account Sheet (`apps/web/src/ops/Ops.tsx`, `apps/web/src/ops/tactile.css`):**
  - Enabled `.op-tactile` for `owner` and `officer` roles while scoping `sr-only` `.op-header` hiding to `.op-hero-page` so non-hero sub-pages (`Accounts`, `Fleet`, `Billing`, `Schedule`, `Payroll`, `Reports`) keep their visible header titles.
  - Added a shared `AccountSheet` modal (`open("account")`) opened from the top-right ringed avatar button, containing user profile info, the `Appearance` (`Dark` | `Light`) toggle (zero theme toggle on either homepage), and `Sign out`.
  - Preserved default dark amber theme (`#0b0c0e` background, `#111317`/`#1a1d22` surfaces, `#f5a524` accent) and existing merged collaborator changes (`data-theme` instructor lock & role-based registration).
- **Owner Overview (`apps/web/src/ops/Owner.tsx`):**
  - Rebuilt with greeting + top-right ringed avatar → **School pulse** hero card (dark grid, radial amber glow, crisp circular route/trend dots, `Reports` pill, plus `Live map` / `Pulse card` Leaflet campus-hub toggle) → full-width amber **`Open business reports`** banner → 2-column split KPIs (`New enrollments` | `★ Outstanding fees`) → period tabs + `Refresh data`, `First-try pass` & `Fleet running cost`, `Revenue by course` amber bar panel, `Payment status` pills, `Collected trend` / `Recent payments` vs `Pending dues` / `Fleet deadlines` / `Fleet cost by vehicle`, 3-column quick shortcut strip, and mobile-only floating bottom quick bar (`Home`, `Board`, `+`, `Billing`, `Fleet`).
- **Officer Portal (`apps/web/src/ops/officer/OfficerPortal.tsx`, `apps/web/src/ops/officer/officer.css`):**
  - Rebuilt `overview`, `enquiries`, `kyc`, and `licences` onto `--t-*` tactile tokens with matching `fg-t-hero` headers + top-right ringed avatar, `Desk priority` hero card (plus `Live map` / `Desk card` Academy → Pune RTO toggle), amber **`Enquiries & approvals`** banner, split KPI cards, sleek single-border tactile cards/rows, and mobile-only floating bottom quick bar (`Desk`, `CRM`, `+`, `KYC`, `RTO`).
- **Verification:** `npm run build` (`5.83s`, `2,339` modules) and `verify-owner-officer.mjs` (`1440` & `390` dark theme default, zero home theme toggle, zero overflow, mobile-only bottom quick bar) passed and were visually inspected. Note: `apps/web/src/ops/verify.mjs` stopped on a pre-existing mismatch from merged commit `46a454f` (`Registered accounts` heading vs legacy `/Database accounts/` assertion in `verify.mjs`).
- **Follow-up — Admin Role Enabled (`Ops.tsx`, `Owner.tsx`):** Added `me?.role === "admin"` to `isTactileRole` and `isHeroPage` so Admin accounts now render the full tactile dark-amber dashboard (`Admin desk`, `Open billing & ledger`, `Learner records`, `Manage accounts`, and `#/overview`, `#/schedule`, `#/billing`, `#/fleet` bottom-bar routes without `/admin/` prefixes). Verified via `npm run build` (`6.04s`) and `verify-admin.mjs` (`1440` & `390`, exit `0`, non-hero `/fleet` header still visible).
- **Follow-up — Instructor Appearance Toggle Restored (`Ops.tsx`, `InstructorPortal.tsx`):** Removed the `data-theme="dark"` lock on `instructor` in `Ops.tsx`, restored `Sun` + `theme`/`setTheme` in `InstructorPortal.tsx`, and added the `.fg-t-theme-switch` (`Dark` | `Light`) segmented control inside the instructor Profile (`shift`) view (zero toggle on Home). Verified via `npm run build` (`10.62s`) and `verify-inst-theme.mjs` (default `dark`, Home toggle count `0`, switches to `light`, persists across reload, switches back to `dark`).
- **Merge Conflict Resolution (`InstructorPortal.tsx`):** Resolved the single merge conflict against `origin/main` (`1bbbd17`: breakdown option + updated Sign in UI) by keeping both `busy, error` and `theme, setTheme` from `useDesk()`. Verified zero remaining conflict markers, `npm test` (**60/60 passed**, 7 files), `npm run build` (`6.18s`, 2,354 modules), and full 7-screen Playwright smoke test (`landing`, `login`, `instructor` with Dark/Light toggle & breakdown banner, `learner`, `officer`, `owner`, `admin` — zero errors, zero overflow).
- **Follow-up — Instructor Light Mode Tokens Fixed (`apps/web/src/ops/instructor/instructor.css`):** Scoped `.op.op-instructor.op-tactile` dark-palette overrides and dark scrollbar rules to `:not([data-theme="light"])` and added `.op.op-instructor[data-theme="light"]` (`color-scheme: light` and light scrollbars) so the existing `Dark` / `Light` Appearance toggle on the instructor Profile (`shift`) tab actually switches the instructor workspace from dark (`rgb(11, 13, 15)`) to the shared light palette (`rgb(255, 255, 255)` / stone / matte-black / `#ff6b00`). Verified with `npm run build` (`6.00s`) and Playwright visual checks at `1440` and `390` (default dark, switches to light, persists across reload, zero overflow/errors).
