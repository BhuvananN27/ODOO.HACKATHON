# FirstGear · First Light

A single-school, loopback demo for Pune. All people, credentials, appointments and money are sample data. Never enter real documents or contact details. School changes persist in SQLite. The RTO, payment processing and notification delivery are simulated.

## Start

Open PowerShell in the repository. On the prepared Windows computer the following command uses the existing Node 24 runtime.

```powershell
Set-Location 'C:\Users\briji\OneDrive\Desktop\Final\ODOO.HACKATHON'
$env:Path = "$env:TEMP\fg-runtime\node_modules\node-win-x64\bin;$env:Path"
node --version
npm.cmd run dev
```

Open [FirstGear](http://127.0.0.1:5173/) or [demo roles](http://127.0.0.1:5173/#/login). Use the numeric loopback address. This machine also had an older, unrelated listener on IPv6 localhost. Stop this session with Ctrl+C before restarting. The API binds to 127.0.0.1 on port 4100. First start creates data/school.sqlite when missing.

For a fresh checkout install Node 24, confirm `node --version`, then run `npm ci` and `npm run dev` at the root. The optional Windows runtime above lives in Temp and can be cleaned by Windows. A normal Node 24 installation replaces it. If your native SQLite install fails, check Node version, platform and access to [better-sqlite3 releases](https://github.com/WiseLibs/better-sqlite3/releases/tag/v12.11.1). This Windows x64 machine needed the official v12.11.1 Node ABI 137 prebuild after npm's install script stalled. Do not mix Node 22 and Node 24 binaries.

## Demonstrate

Use [DEMO.md](DEMO.md). Select **Sign in** and any demo role. To use the email form, enter a role name (admin, owner, instructor, learner or parent) followed by `@firstgear.test` and password `FirstGear!`. Sign out through the arrow beside the account name. No external accounts are required.

The 3D switch, scene arrows, time ruler, chapter buttons and native scrolling share a single journey. On phones and reduced-motion screens local stills replace motion. The garage offers Garage, Plan and List views. The operational pages can be used without WebGL.

## Build and review

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run e2e
npm.cmd run verify:tour
```

The production client is in apps/web/dist. With the API running, use `npm.cmd run preview -- --host 127.0.0.1` and open http://127.0.0.1:4173/. Browser checks require installed Chrome. They run isolated in-memory schools, so they do not reset the local demo. The role suite uses ports 5181 and 4123. The production tour uses 4180 and 4125 and refreshes verification/after. To record it, install the Playwright encoder with `npx playwright install ffmpeg`, then run `npm run verify:tour -- --film`. Browser and database startup may take longer during development dependency pre-bundling.

See [research](CREATIVE_RESEARCH.md), [visual evidence](verification/), [quality log](QA_LOG.md), [measurements](PERF_LOG.md), [asset register](ASSETS.md), [API and data limits](apps/api/README.md) and [handoff](PROGRESS.md). The original problem is preserved in REQUIREMENTS.md. SPEC.md includes historical plans and targets.

Optional accessibility smoke check with the local development server running — node art/access.mjs signs into a seeded demo account, opens the booking dialog without saving a lesson, and prints targeted axe findings. Use only with a synthetic school.

## Role access and scope



- `admin@firstgear.test` — full office operations
- `owner@firstgear.test` — reports, payroll, share links, and full office access
- `instructor@firstgear.test` — own lessons & learner handover assessments
- `learner@firstgear.test` — personal schedule, practice tests, progress & invoices
- `parent@firstgear.test` — read-only linked learner progress & invoices

## Key Guarantees & Scope

- **Non-WebGL access:** Public enquiry form, fleet garage list, and all role workflows operate fully without WebGL. Static WebP stills back the landing showcase on phones, reduced-motion, and software fallback paths.
- **Database conflict enforcement:** `lesson_slots` enforces unique `(learner_id, slot_start)`, `(vehicle_id, slot_start)`, and `(instructor_id, slot_start)` quarter-hour rows inside immediate SQLite transactions.
- **Local demo only:** Payment recording, RTO test confirmations, and outbox notifications are simulated locally. See [apps/api/contract.md](apps/api/contract.md), [apps/api/README.md](apps/api/README.md), and [DECISIONS.md](DECISIONS.md) for details.

## Asset & Licence Notes

- Fonts: local `@fontsource-variable` packages with licence texts under `apps/web/public/credits/`.
- Vehicle GLBs: CC0 1.0 derivatives documented in [ASSETS-VEHICLES.md](ASSETS-VEHICLES.md).
