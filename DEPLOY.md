# Hosting FirstGear (Desktop & Phone)

FirstGear is configured to run as **one self-hosted Node 24 service** serving both the API (`/api/v1/*`) and the built React/Vite web app (`apps/web/dist`) on the **same origin** — avoiding CORS issues and third-party cookie blocking on iPhone Safari.

## Provisioning and release gates

Use Node 24. Deploy one instance with a private persistent volume and HTTPS termination. Configure NODE_ENV=production, DATA_PATH, a strong random SESSION_SECRET in the host's secret manager, and the expected PORT. Set TRUST_PROXY=1 only behind a trusted proxy that replaces forwarded headers. Verify any platform auto-detection. Redirect all HTTP at the edge. Session cookies are Secure in production.

On a new production volume the school starts empty and first-owner setup is locked. Keep the service private, temporarily set ALLOW_INITIAL_SETUP=1, start the app, and create the first owner at /#/login. Remove that setting, restart, check login and only then expose the service. Never enable public setup. Leave ALLOW_DEMO unset and set DISABLE_DEMO_BUTTONS=1 for real use. ALLOW_DEMO=1 permits seeded accounts and is reserved for a separate, synthetic school. Hiding the buttons alone does not disable seeded passwords outside production.

Existing databases are preserved. Check for a working non-demo owner before changing modes. If there are only demo users, provision a separate clean volume or create and test a regular owner in an isolated trusted environment first. Do not reset the existing volume. Test backup and restore, restrict access to SQLite and its WAL, review historic demo data and logs, and check the [release gates](AUDIT.md) before launch.

---

## Option 1 — Railway Single-Service (Recommended)
Best fit for this codebase: zero cold starts, native persistent disk for SQLite, same-origin cookies on Android & iPhone, one HTTPS URL.

1. Push your branch (`instructor` or `main`) to GitHub.
2. In **Railway** → **New Project** → **Deploy from GitHub Repo** → select `BhuvananN27/ODOO.HACKATHON` (pick your branch).
   - Railway detects `railway.json` + `Dockerfile` automatically.
3. Add a **Volume** mounted at `/data` (keeps `school.sqlite` across redeploys).
4. Set environment variables:
   - `DATA_PATH=/data/school.sqlite`
   - `TRUST_PROXY=1`
   - `SESSION_SECRET=<random 48+ char string>`
5. Under **Networking** → **Generate Domain**.
6. Open `https://<your-domain>/api/v1/health` (expect `{"ok":true,...}`) and `https://<your-domain>/#/login` on your phone.

---

## Option 2 — Render (Alternative)
1. Push your branch to GitHub.
2. In **Render** → **New** → **Blueprint** → select the repo.
   - `render.yaml` configures Docker, `/api/v1/health`, `SESSION_SECRET`, and a 1 GB `/data` disk.
3. Open your generated `https://<service>.onrender.com` URL.

---

## Option 3 — Vercel Frontend + Railway Backend (Hybrid)
Use this only if you explicitly want static assets on Vercel's edge network while running the API on Railway.

1. Deploy the backend on **Railway** first (Option 1 above; optionally set `SERVE_WEB=0`).
2. Edit [vercel.json](vercel.json) and replace `REPLACE-WITH-YOUR-RAILWAY-DOMAIN.up.railway.app` with your real Railway domain.
   - The `/api/:path*` rewrite keeps requests **same-origin** from the browser's perspective so `HttpOnly` session cookies work on **iPhone Safari** too.
3. Import the repo in **Vercel** (`buildCommand: npm run build`, `outputDirectory: apps/web/dist`) and deploy.

---

## Installing on Your Phone (PWA)
Once your HTTPS URL is live:
- **Android (Chrome):** Open the URL → menu (`⋮`) → **Install app / Add to Home screen**.
- **iPhone (Safari):** Open the URL → **Share** icon → **Add to Home Screen**.

Both use the generated icons (`icon-192.png`, `icon-512.png`, `apple-touch-icon.png`) and open directly into `/#/app` in standalone full-screen mode with safe-area padding for notched phones.

## Local demonstration

Use [the loopback demo](DEMO_GUIDE.md). Development defaults to 127.0.0.1. For a phone, use an isolated HTTPS deployment with synthetic records. Avoid exposing a demo school to a public network.
