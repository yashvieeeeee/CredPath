# CredPath

A privacy-first personal credit health and improvement platform, built as a prototype for the **Product Engineer Intern** assignment at Sure.

CredPath uses **self-reported credit metrics only**. It does not connect to credit bureaus, ask for PAN, Aadhaar, card numbers, or bank logins, or show loan ads.

---

## Features

- **Utilisation & Risk Analysis:** Overall and per-account revolving credit utilisation, payment risk, enquiry risk, overall risk level, and data completeness / consistency checks.
- **Rupee Paydown Targets:** Exact `₹` reduction needed to reach the illustrative `30%` and `10%` utilisation guidelines (educational heuristics, not official bureau cutoffs).
- **Explainable Recommendations:** Deterministic, rule-based recommendations ranked `Critical` → `High` → `Medium` → `Low`, stating the exact metric and rule trigger with zero fabricated score predictions.
- **Improvement Action Tracker:** Persistent task statuses (`pending`, `in_progress`, `completed`) and personal notes that carry over across re-analysis runs via stable `rule_code` matching.
- **Utilisation Simulator:** Interactive sandbox for adjusting hypothetical balances and limits with instant band shifts and a comparison bar chart.
- **Progress Tracking:** Timestamped SQLite snapshots plotted as historical utilisation and balance vs. limit trend charts.

---

## Architecture

```text
React + Vite + Tailwind (Frontend)  --HTTP/JSON-->  Flask REST API (Backend)  -->  SQLite (credpath.db)
                                                           |
                                                           +-- Pure Python Analysis & Recommendation Engine
```

- **Frontend (`frontend/`):** React 18, Vite, Tailwind CSS v3, React Router, Axios, Chart.js (`react-chartjs-2`).
- **Backend (`backend/`):** Modular Flask app factory with Blueprints, input validation (`validators.py`), sensitive-key blocking, centralised JSON error envelopes, CORS, and SQLite with `PRAGMA foreign_keys = ON`.
- **Engine (`backend/services/`):** Pure Python `calculator.py`, `recommender.py`, and `analyzer.py` (fully testable independent of HTTP/Flask).

---

## Run Locally (Windows PowerShell)

Requires **Python 3.10+** and **Node.js 18+**. Run these commands from the project root.

### Backend (`http://localhost:5000`)

```powershell
Set-Location backend
python -m venv .venv                                          # first time only
.\.venv\Scripts\python.exe -m pip install -r requirements.txt # first time only
.\.venv\Scripts\python.exe app.py
```

*(Optional)* Copy `backend\.env.example` to `backend\.env` to customise `PORT`, `DB_PATH`, `CORS_ORIGINS`, or `FLASK_DEBUG`.

### Frontend (`http://localhost:5173`, in a second terminal)

```powershell
Set-Location frontend
npm install   # first time only
npm run dev
```

*(Optional)* Copy `frontend\.env.example` to `frontend\.env` to customise `VITE_API_BASE_URL`.

---

## Tests

Run the backend and rule-engine unit/integration suite (`66` tests):

```powershell
& backend\.venv\Scripts\pytest.exe backend\tests -v
```

Run the frontend unit tests (Vitest) and production build:

```powershell
Set-Location frontend
npm test
npm run build
```

---

## Demo Personas

Three clearly labelled demo profiles can be loaded from the Welcome screen or Dashboard via `POST /api/profile/demo`:

- **Aarav (Demo)** — High utilisation (`76.7%`, `₹46,000 / ₹60,000`), `0` missed payments, `2` enquiries.
- **Meera (Demo)** — Recovery stage (`65.0%`), `2` missed payments, currently overdue, `4` enquiries.
- **Rohan (Demo)** — Healthy maintenance (`18.0%`), on-time payments, auto-pay enabled, `1` enquiry.

---

## Key REST Endpoints

| Endpoint | Method | Purpose |
| :--- | :--- | :--- |
| `/api/health` | `GET` | Service and SQLite database connectivity check |
| `/api/profile` | `GET` | Retrieve active credit profile |
| `/api/profile` | `POST` | Create or update credit profile, run analysis, log snapshot |
| `/api/profile/demo` | `POST` | Load labelled demo profile (`aarav`, `meera`, or `rohan`) |
| `/api/dashboard` | `GET` | Aggregated KPIs, metrics, task summary, top 3 recs, recent progress |
| `/api/analyze` | `POST` | Re-run analysis on saved profile or preview inline payload |
| `/api/recommendations` | `GET` | Prioritised recommendations (`?priority=`, `?status=`) |
| `/api/actions/<id>` | `PATCH` | Update task status and/or personal note; logs snapshot |
| `/api/progress` | `GET` | Chronological progress history snapshots |

---

## Deployment

### Deploy on Vercel (Recommended for Demo)

This repository supports **two** Vercel deployment modes:

1. **Multi-service Vercel project (Vercel Services — zero env vars required)**
   - Import the repo in Vercel with **Root Directory** set to the repository root (`.`).
   - [`vercel.json`](vercel.json) defines two services sharing one domain:
     - `backend` (`root: "backend"`, `framework: "flask"`, `entrypoint: "wsgi:app"`) — receives `/api/(.*)`
     - `frontend` (`root: "frontend"`, `framework: "vite"`) — receives `/(.*)`
   - No internal service bindings are needed because the browser-side SPA calls the public same-origin `/api/*` rewrite, and `backend` does not call any other service.
   - Test both services together locally with `vercel dev` (or run Flask + Vite separately; Vite's dev proxy forwards `/api` to `http://127.0.0.1:5000`).
   - *Important SQLite caveat:* Vercel serverless filesystems are read-only except `/tmp`, and `/tmp` is ephemeral per instance (data resets across cold starts/redeploys and is not shared across concurrent instances). `backend/config.py` automatically defaults `DB_PATH` to `/tmp/credpath.db` when `VERCEL` is set so the demo runs cleanly without read-only DB errors.

2. **Frontend-only on Vercel + external persistent backend**
   - Import the repo in Vercel with **Root Directory** set to `frontend`.
   - Vercel uses [`frontend/vercel.json`](frontend/vercel.json) for SPA deep-link rewrites and security headers.
   - Set `VITE_API_BASE_URL` in Vercel (e.g. `https://your-api.onrender.com/api`), and set `CORS_ORIGINS` on your backend to your Vercel domain (e.g. `https://your-app.vercel.app`).
   - Use this option if you need durable SQLite persistence on a mounted disk (Render/Railway/Docker).

### Other platforms

The repository also includes production configs for **Render** (`render.yaml`), **Netlify / Cloudflare Pages** (`frontend/public/_redirects`), **Procfile** hosts (`backend/Procfile`), **Docker** (`backend/Dockerfile`), and **GitHub Actions CI** (`.github/workflows/ci.yml`).

### Environment variables

**Backend (`backend/`):**

| Variable | Example (Production) | Purpose |
| :--- | :--- | :--- |
| `FLASK_DEBUG` | `false` | Must be `false` in production (hides tracebacks) |
| `PORT` | `5000` (usually set by host) | Bind port for Gunicorn |
| `DB_PATH` | `/var/data/credpath.db` | SQLite file path (parent directory is auto-created) |
| `CORS_ORIGINS` | `https://your-app.vercel.app` | Comma-separated allowed origins (trailing slashes stripped) |

**Frontend (`frontend/`):**

| Variable | Example (Production) | Purpose |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | `https://your-api.onrender.com/api` | Base URL for backend API requests (baked in at build time) |

### Platform options

- **Render Blueprint:** Connect the repo in Render and deploy from `render.yaml`, then set `CORS_ORIGINS` on `credpath-api` and `VITE_API_BASE_URL` on `credpath-web` to each other's public URLs.
- **Separate hosts (e.g. Render/Railway API + Vercel/Netlify frontend):**
  - Backend root directory: `backend` — start command `gunicorn wsgi:app --bind 0.0.0.0:$PORT --workers 1 --threads 4 --timeout 60` (uses `--workers 1` to keep SQLite writes safe alongside WAL mode). Health check path: `/api/health`.
  - Frontend root directory: `frontend` — build command `npm ci && npm run build`, output directory `dist`. Both `vercel.json` and `public/_redirects` rewrite deep links (e.g. `/analysis`, `/actions`, `/account`) to `/index.html`.
- **Docker (backend):**

  ```powershell
  docker build -t credpath-api backend
  docker run -p 5000:5000 -e CORS_ORIGINS=https://your-frontend.example.com -v credpath-data:/app/data credpath-api
  ```

> **SQLite persistence note:** Free PaaS tiers often use ephemeral filesystems that reset on redeploy or spin-down. Mount a persistent volume and point `DB_PATH` to it if you need user data to survive restarts.

---

## Documentation

- [Product research](docs/01-product-research.md)
- [PRD](docs/02-prd.md)
- [Architecture](docs/03-architecture.md)
- [Design system](docs/04-design-system.md)

---

## Out of Scope for the MVP

Multi-user authentication, PDF credit report parsing, due-date reminders, multi-card payoff optimiser, and managed cloud database migrations.
