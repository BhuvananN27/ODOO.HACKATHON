# FirstGear — Driving School Management System

Digital backbone for a Pune driving school (12 dual-control cars, 6 scooters, 10 instructors, 4 courses). Local-first demo built with **npm workspaces on Node 24**, **React 19 + Vite 7 + Tailwind 4 + Three.js/R3F**, and **Fastify 5 + Drizzle ORM + SQLite (`better-sqlite3`)**.

## Prerequisites

- **Node.js 24** (`node -v`) and npm

## Commands (run from repository root)

```sh
npm ci             # install dependencies from lockfile
npm run dev        # run API (127.0.0.1:4100) + Web (127.0.0.1:5173)
npm run build      # type-check (tsc --noEmit) + Vite production build
npm test           # run shared rule & API integration tests (Vitest)
npm run demo:reset # reset local data/school.sqlite (stop API first)
node apps/web/src/ops/verify.mjs # responsive Playwright smoke + screenshots
```

## Demo Accounts

Shared demo password: `FirstGear!`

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
