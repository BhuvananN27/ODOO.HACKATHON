# Hosting FirstGear (Desktop & Phone)

FirstGear is configured to run as **one self-hosted Node 24 service** serving both the API (`/api/v1/*`) and the built React/Vite web app (`apps/web/dist`) on the **same origin** — avoiding CORS issues and third-party cookie blocking on iPhone Safari.

> [!IMPORTANT]
> **Hackathon demo reminder:** Do not put real customer PII or real credentials into the public demo. Change `SESSION_SECRET` and replace demo passwords (`FirstGear!`) before any production launch.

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

## Quick Local Network Test on Your Phone (Before Deploying)
1. Run `npm run build && npm start` on your laptop (Node 24).
2. Find your laptop's Wi-Fi IP (`ipconfig` on Windows).
3. Open `http://<your-laptop-ip>:4100/#/login` from your phone on the same Wi-Fi.
