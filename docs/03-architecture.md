# Phase 3: System Architecture & Database Design — CredPath

> **Status:** MVP Implemented — Flask backend, deterministic rule engine, SQLite persistence, and React frontend are built and verified against automated tests and contract checks.

---

## 1. High-Level System Architecture

CredPath uses a clean, monolithic **client–server REST architecture** designed for simplicity, auditability, and zero unnecessary infrastructure.

```mermaid
flowchart LR
    subgraph Client["Frontend (React + Vite + Tailwind)"]
        UI["Pages & Reusable Components"]
        Charts["Chart.js Visualisations"]
        Sim["Utilisation Simulator (live preview)"]
        API["Axios API Service Layer"]
    end

    subgraph Server["Backend (Python + Flask)"]
        Routes["REST API Blueprints (/api/*)"]
        Val["Validation Layer (schemas/validators)"]
        Engine["Analysis & Recommendation Engine (Pure Python)"]
        Repo["Data Access Layer (Parameterised SQL)"]
        Err["Centralised Error Handler & CORS"]
    end

    DB[("SQLite Database\ncredpath.db")]

    UI --> Charts
    UI --> Sim
    UI --> API
    API -- "JSON over HTTP REST" --> Routes
    Routes --> Val
    Val --> Engine
    Val --> Repo
    Engine --> Repo
    Repo --> DB
    Err -.-> Routes
```

### Key Architectural Decisions & Rationale
1. **Why SQLite instead of PostgreSQL?** Zero external setup for an internship reviewer running the prototype locally; supports ACID transactions, foreign keys (`PRAGMA foreign_keys = ON`), `CHECK` constraints, and parameterised queries. Schema maps 1:1 to Postgres later if needed.
2. **Why Flask Blueprints + Pure Service Modules?** Keeps HTTP concerns (status codes, JSON parsing) strictly separate from domain logic (`calculator.py`, `recommender.py`), making business rules 100% unit-testable without spinning up a server.
3. **Why No Microservices / Docker Mandatory?** For an MVP prototype, a single Flask API + Vite dev server runs in two terminals in under 2 minutes with zero operational friction.
4. **Why Deterministic Rule Engine instead of ML?** Explainability, regulatory defensibility, zero black-box hallucinations, and no fabricated score-prediction datasets. Every recommendation maps directly to an auditable condition.
5. **Single Active Profile Pattern (MVP):** `user_profiles` supports multiple profiles cleanly in the schema, while the MVP UX focuses on the active workspace profile (plus a one-click labelled demo profile) to avoid login friction during evaluation.

---

## 2. Frontend & Backend Responsibilities

| Layer | Owns | Does NOT Own |
| :--- | :--- | :--- |
| **React Frontend** | Rendering, routing, responsive layout, immediate client-side form feedback, Chart.js rendering, interactive simulator preview (mirroring exact backend formula), API loading/empty/error states, clearly labelled offline demo fallback. | Canonical persistence, server-side validation authority, recommendation rule generation, score/risk band truth. |
| **Flask Backend** | Authoritative input validation, database persistence (SQLite), utilisation & risk calculations, rule-based recommendation generation, action task state transitions, progress snapshot recording, CORS policy, structured error envelopes. | UI rendering, presentation formatting (currency symbols, chart colours). |
| **SQLite Database** | Durable storage, referential integrity (`ON DELETE CASCADE`), `CHECK` constraints, timestamps, query indexing. | Business rules or calculation caching without source fields. |

---

## 3. Proposed Modular Folder Structure

```text
CredPath/
├── docs/
│   ├── 01-product-research.md
│   ├── 02-prd.md
│   ├── 03-architecture.md
│   └── 04-design-system.md
├── backend/
│   ├── app.py                   # Flask app factory, CORS, blueprints, error handlers
│   ├── config.py                # Env-driven config (DB_PATH, CORS_ORIGINS, DEBUG)
│   ├── db.py                    # SQLite connection helper & idempotent schema init
│   ├── validators.py            # Strict field validation & sanitisation helpers
│   ├── services/
│   │   ├── __init__.py
│   │   ├── calculator.py        # Utilisation, paydown targets, enquiry/payment metrics
│   │   ├── recommender.py       # Explainable rule-based engine + prioritisation
│   │   └── analyzer.py          # Orchestrates profile -> metrics -> recs -> snapshot
│   ├── routes/
│   │   ├── __init__.py
│   │   ├── health.py            # GET /api/health
│   │   ├── profile.py           # GET /api/profile, POST /api/profile, POST /api/profile/demo
│   │   ├── analysis.py          # POST /api/analyze, GET /api/dashboard
│   │   ├── recommendations.py   # GET /api/recommendations, PATCH /api/actions/<id>
│   │   └── progress.py          # GET /api/progress
│   ├── seed.py                  # Clearly labelled sample/demo profile seeder
│   ├── tests/
│   │   ├── test_calculator.py   # Edge-case utilisation & metric tests
│   │   ├── test_recommender.py  # 5 core user scenario tests
│   │   └── test_api.py          # End-to-end Flask test client CRUD & error tests
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   ├── .env.example
│   └── src/
│       ├── main.jsx
│       ├── App.jsx              # Router + layout shell
│       ├── index.css            # Tailwind directives + design system CSS tokens
│       ├── api/
│       │   ├── client.js        # Axios instance, timeout, error normaliser
│       │   └── credpathApi.js   # Typed-style endpoint methods
│       ├── data/
│       │   └── demoFallback.js  # Clearly labelled offline demo dataset
│       ├── components/
│       │   ├── layout/          # Sidebar, MobileNav, PageHeader, DisclaimerBanner
│       │   ├── ui/              # Card, Badge, Button, Input, StatCard, Alert, EmptyState, Skeleton
│       │   ├── charts/          # UtilisationDoughnut, BalanceComparisonBar, ProgressTrendChart
│       │   └── domain/          # RecommendationCard, ActionRow, ScoreDisplay, RiskPill
│       ├── pages/
│       │   ├── WelcomePage.jsx
│       │   ├── ProfileFormPage.jsx
│       │   ├── DashboardPage.jsx
│       │   ├── AnalysisPage.jsx
│       │   ├── RecommendationsPage.jsx
│       │   ├── ActionTrackerPage.jsx
│       │   └── SimulatorPage.jsx
│       ├── utils/
│       │   ├── format.js        # INR currency, %, dates
│       │   └── validation.js    # Client-side form validation mirroring backend rules
│       └── context/
│           └── CredPathContext.jsx # Shared state (profile, dashboard, demo mode flag)
├── .gitignore
└── README.md
```

---

## 4. Database Schema & Entity Relationship Diagram

```mermaid
erDiagram
    user_profiles ||--o{ credit_profiles : owns
    credit_profiles ||--o{ credit_metrics : generates
    credit_profiles ||--o{ recommendations : receives
    recommendations ||--o| improvement_tasks : tracks
    credit_profiles ||--o{ progress_history : records

    user_profiles {
        INTEGER id PK
        TEXT display_name
        INTEGER is_demo
        TEXT created_at
        TEXT updated_at
    }

    credit_profiles {
        INTEGER id PK
        INTEGER user_id FK
        TEXT profile_label
        INTEGER self_reported_score
        REAL total_credit_limit
        REAL outstanding_balance
        INTEGER accounts_count
        INTEGER missed_payments_12m
        INTEGER has_overdue_payment
        INTEGER recent_enquiries_6m
        INTEGER oldest_account_months
        INTEGER has_unfamiliar_account
        INTEGER uses_autopay
        TEXT accounts_json
        TEXT notes
        TEXT created_at
        TEXT updated_at
    }

    credit_metrics {
        INTEGER id PK
        INTEGER credit_profile_id FK
        REAL utilisation_pct
        TEXT utilisation_band
        REAL paydown_to_30_pct
        REAL paydown_to_10_pct
        TEXT payment_risk_level
        TEXT enquiry_risk_level
        TEXT overall_risk_level
        INTEGER risk_flag_count
        INTEGER profile_completeness_pct
        TEXT calculated_at
    }

    recommendations {
        INTEGER id PK
        INTEGER credit_profile_id FK
        TEXT rule_code
        TEXT title
        TEXT category
        TEXT priority
        INTEGER priority_rank
        TEXT identified_issue
        TEXT explanation
        TEXT recommended_action
        TEXT expected_benefit
        TEXT disclaimer
        INTEGER is_active
        TEXT created_at
    }

    improvement_tasks {
        INTEGER id PK
        INTEGER recommendation_id FK
        INTEGER credit_profile_id FK
        TEXT status
        TEXT user_note
        TEXT completed_at
        TEXT updated_at
    }

    progress_history {
        INTEGER id PK
        INTEGER credit_profile_id FK
        REAL utilisation_pct
        REAL outstanding_balance
        REAL total_credit_limit
        INTEGER missed_payments_12m
        INTEGER recent_enquiries_6m
        TEXT overall_risk_level
        INTEGER completed_tasks_count
        INTEGER total_tasks_count
        TEXT label
        TEXT recorded_at
    }
```

### Important Constraints & Indexes
- `PRAGMA foreign_keys = ON;` enforced on every SQLite connection.
- `CHECK (total_credit_limit >= 0)` and `CHECK (outstanding_balance >= 0)`.
- `CHECK (missed_payments_12m >= 0)` and `CHECK (recent_enquiries_6m >= 0)`.
- `CHECK (self_reported_score IS NULL OR (self_reported_score >= 300 AND self_reported_score <= 900))`.
- `CHECK (priority IN ('critical', 'high', 'medium', 'low'))`.
- `CHECK (status IN ('pending', 'in_progress', 'completed'))`.
- Indexes on `credit_metrics(credit_profile_id, calculated_at)`, `recommendations(credit_profile_id, is_active, priority_rank)`, `improvement_tasks(credit_profile_id, status)`, and `progress_history(credit_profile_id, recorded_at)`.
- **No sensitive PII columns:** No PAN, Aadhaar, email, phone, full card number, CVV, or bank account numbers exist anywhere in the schema.
- **Task Status Preservation:** Each recommendation stores a stable `rule_code` (e.g., `HIGH_UTILISATION`). When a user re-runs `/api/analyze` without resolving the underlying risk, existing `improvement_tasks.status` for the same `rule_code` is preserved instead of resetting user progress.

---

## 5. Information Flow (Input → Analysis Engine → UI)

```text
1. User fills Credit Profile Form (limits, balances, missed payments, enquiries, flags).
2. Frontend runs instant client-side validation and sends POST /api/profile via Axios.
3. Flask route parses JSON → validators.py enforces types, ranges, non-negative rules, and strips unexpected keys.
4. Validated record saved to `user_profiles` + `credit_profiles` (parameterised SQL).
5. `analyzer.run_analysis(profile_id)` runs automatically:
   a. `calculator.compute_metrics(profile)` calculates utilisation %, exact ₹ paydown targets, payment/enquiry risk levels, completeness %.
   b. Inserts row into `credit_metrics`.
   c. `recommender.generate_recommendations(profile, metrics)` evaluates deterministic rules, ranks by severity & behavioural benefit, preserves prior task statuses by `rule_code`.
   d. Updates `recommendations` + `improvement_tasks`.
   e. Appends a dated snapshot into `progress_history`.
6. Response returns profile + computed metrics + summary so the UI updates immediately.
7. Dashboard (`GET /api/dashboard`), Recommendations (`GET /api/recommendations`), Action Tracker (`PATCH /api/actions/<id>`), and Progress (`GET /api/progress`) all read live persisted state from SQLite.
```

---

## 6. REST API Specification

Base URL (local dev): `http://localhost:5000/api`

All responses use a consistent JSON envelope:
- **Success:** `{ "success": true, "data": { ... }, "meta": { "is_demo": false, "disclaimer": "..." } }`
- **Error:** `{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "...", "details": { "field": "reason" } } }`

| Endpoint | Method | Purpose | Status Codes |
| :--- | :--- | :--- | :--- |
| `/api/health` | `GET` | Service & DB connectivity health check | `200`, `500` |
| `/api/profile` | `GET` | Retrieve active credit profile | `200`, `404` |
| `/api/profile` | `POST` | Create or update profile, run analysis, log snapshot | `201`/`200`, `400` |
| `/api/profile/demo` | `POST` | Load clearly labelled sample profile (`aarav`, `meera`, or `rohan`) & run analysis | `201`, `400` |
| `/api/dashboard` | `GET` | Aggregated payload: profile, latest metrics, task stats, top 3 recs, recent progress | `200`, `404` |
| `/api/analyze` | `POST` | Re-run analysis engine on saved profile (or optional inline payload preview) | `200`, `400`, `404` |
| `/api/recommendations` | `GET` | Full prioritised recommendations joined with task status (`?priority=`, `?status=`); returns both `recommendation_id` and `task_id` | `200`, `400`, `404` |
| `/api/actions/<id>` | `PATCH` | Update improvement task status (`pending`, `in_progress`, `completed`) & optional note; records progress update | `200`, `400`, `404` |
| `/api/progress` | `GET` | Chronological progress history snapshots for Chart.js trend lines | `200`, `404` |

### Sample Request & Response Examples

**`POST /api/profile` Request:**
```json
{
  "display_name": "Aarav",
  "profile_label": "Primary Credit Profile",
  "self_reported_score": 688,
  "total_credit_limit": 60000,
  "outstanding_balance": 46000,
  "accounts_count": 1,
  "missed_payments_12m": 0,
  "has_overdue_payment": false,
  "recent_enquiries_6m": 2,
  "oldest_account_months": 14,
  "has_unfamiliar_account": false,
  "uses_autopay": false,
  "accounts": [
    { "label": "Primary Card", "limit": 60000, "balance": 46000 }
  ]
}
```

**`GET /api/dashboard` Response (excerpt):**
```json
{
  "success": true,
  "data": {
    "profile": {
      "id": 1,
      "display_name": "Aarav",
      "is_demo": false,
      "self_reported_score": 688,
      "total_credit_limit": 60000.0,
      "outstanding_balance": 46000.0
    },
    "metrics": {
      "utilisation_pct": 76.7,
      "utilisation_band": "High Risk",
      "paydown_to_30_pct": 28000.0,
      "paydown_to_10_pct": 40000.0,
      "payment_risk_level": "Low",
      "enquiry_risk_level": "Low",
      "overall_risk_level": "High",
      "risk_flag_count": 1,
      "profile_completeness_pct": 100
    },
    "tasks_summary": {
      "total": 3,
      "pending": 3,
      "in_progress": 0,
      "completed": 0,
      "completion_pct": 0
    },
    "top_recommendations": [
      {
        "task_id": 10,
        "rule_code": "HIGH_UTILISATION",
        "title": "Reduce Revolving Credit Utilisation",
        "priority": "high",
        "identified_issue": "Current utilisation is 76.7% (₹46,000 of ₹60,000).",
        "explanation": "Using more than 50% of available revolving credit signals high reliance on credit lines. Educational guideline is under 30% (ideally under 10%).",
        "recommended_action": "Pay down approximately ₹28,000 before your next statement generation date to bring utilisation down to 30%.",
        "expected_benefit": "Lower statement-date utilisation generally supports a stronger borrower risk profile over time.",
        "status": "pending"
      }
    ]
  },
  "meta": {
    "is_demo": false,
    "disclaimer": "Self-reported educational analysis only. CredPath does not access live CIBIL or credit bureau data and does not promise specific score increases."
  }
}
```

**`PATCH /api/actions/10` Request:**
```json
{
  "status": "completed",
  "user_note": "Scheduled mid-cycle card payment of ₹20,000."
}
```

---

## 7. Data Validation & Error Handling Strategy

- **Allowlist Input Parsing & PII Guardrail:** Only explicitly defined fields are accepted; benign unknown keys are ignored (prevents mass assignment). Explicit sensitive identifier keys (`pan`, `aadhaar`, `card_number`, `bank_account_number`, `cvv`, `ifsc`, etc.) are rejected with `400 SENSITIVE_DATA_NOT_ALLOWED`.
- **Type & Range Coercion:** Numeric inputs rejected if `NaN`, `Infinity`, booleans disguised as ints, or negative. Optional fields cleanly normalised to `None`.
- **Per-Account Consistency:** If individual `accounts[]` are provided, validate each item (`label` length ≤ 50, `limit >= 0`, `balance >= 0`). Aggregate totals are preserved as entered, and any mismatch against account sums or `accounts_count` triggers an `INCONSISTENT_ACCOUNTS` recommendation.
- **Structured HTTP Errors:**
  - `400`: Malformed JSON or field-level validation error (includes `details` map).
  - `404`: Resource/profile/task ID not found.
  - `405`: Method not allowed.
  - `500`: Safe generic error message (stack traces logged locally only when `DEBUG=true`; never leaked in JSON).
- **Frontend Error Handling:** Axios response interceptor normalises network failures, timeouts (`10s`), and API errors into consistent user-readable messages. Submission buttons disable while requests are in flight to prevent duplicate writes.

---

## 8. Security & Privacy Considerations

1. **Zero Sensitive PII:** Explicitly forbids and omits PAN, Aadhaar, card numbers, CVV, OTPs, and bank passwords.
2. **SQL Injection Prevention:** 100% parameterised `?` placeholders in SQLite queries — zero string interpolation.
3. **XSS Safety:** React's default text escaping + no `dangerouslySetInnerHTML`.
4. **CORS Restriction:** Configured via `CORS_ORIGINS` environment variable (defaults strictly to local Vite dev origins, e.g., `http://localhost:5173`).
5. **Safe Logging:** Request logs record method, path, status, and latency — never financial payloads or user notes.
6. **Environment Configuration:** `DB_PATH`, `CORS_ORIGINS`, `FLASK_DEBUG`, `PORT` read from `.env` (with `.env.example` committed and `.env` / `*.db` gitignored).
7. **Clear Attribution & Honesty:** Persistent non-bureau disclaimer in API `meta` and UI shell.
