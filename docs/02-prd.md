# Phase 2: Product Requirements Document (PRD) — CredPath

| Metadata | Value |
| :--- | :--- |
| **Product Name** | CredPath |
| **Version** | 1.0 (MVP Specification) |
| **Owner** | Product Engineering (Sure Internship Assignment) |
| **Status** | MVP Implemented (Backend, Rule Engine, Frontend) |
| **Stack Target** | React + Vite + Tailwind CSS / Python Flask / SQLite / Chart.js |

---

## 1. Product Overview & Objectives

### Overview
**CredPath** is a personal credit health and financial habit improvement platform. Users enter non-sensitive, self-reported credit profile metrics and receive:
- A transparent credit profile health summary (risk indicators, **not** an invented CIBIL score).
- Real-time **credit utilisation**, **payment behaviour**, and **enquiry** analysis.
- An **explainable, prioritised recommendation engine**.
- A persistent **personalised improvement action plan**.
- An interactive **credit utilisation "what-if" simulator**.
- Historical **progress tracking** across saved snapshots.

### Objectives
1. **Demystify Credit Health:** Translate raw balances, limits, missed payments, and enquiries into plain-English insights backed by transparent rules.
2. **Drive Concrete Action:** Convert diagnostic findings into a ranked checklist with persistent completion state.
3. **Prevent Harmful Myths:** Actively warn users against common credit-damaging actions without pushing credit products.
4. **Protect User Privacy:** Deliver full MVP value with zero PAN, Aadhaar, full account numbers, or live bureau scraping.
5. **Ship a Clean, Verifiable Prototype:** Keep architecture modular, reliable, and realistically scoped for a single developer.

---

## 2. Target Users
- **Primary:** Indian salaried/self-employed adults (21–38) holding 1–5 credit cards or loans who want to understand and improve their creditworthiness responsibly (Personas: *Aarav — high utilisation*, *Meera — recovery from missed payments & enquiries*, *Rohan — healthy profile maintenance*).
- **Secondary (Assignment Reviewers):** Engineers and product leaders evaluating product thinking, fintech ethics, code quality, and end-to-end full-stack execution.

---

## 3. Core MVP Features Specification

### 3.1 Credit Profile Input
- **What it does:** Collects structured, non-sensitive credit profile details (display label, optional self-reported credit score band/value with clear disclaimer, total credit limit, outstanding balance, optional individual account summaries, missed/late payment count, overdue status flag, recent hard enquiries in 3–6 months, oldest account age, unfamiliar account flag, payment reminder habit).
- **Why the user needs it:** Enables personalised, non-generic guidance without risky KYC/bureau uploads.
- **Required input:** Profile name, total credit limit (`≥ 0`), outstanding balance (`≥ 0`), missed/late payments count (`≥ 0`), recent enquiries count (`≥ 0`), overdue status (`boolean`), unfamiliar account flag (`boolean`). Optional: individual accounts, oldest account age (months), self-reported bureau score (300–900, optional), monthly payment notes.
- **Output:** Validated profile persisted in SQLite + instant trigger of analysis & snapshot creation.
- **Success metric:** Profile submission completion rate ≥ 65%; validation error resolution < 15 seconds.

### 3.2 Credit Health Dashboard
- **What it does:** Single executive overview showing key computed metrics (aggregate utilisation %, risk level badge, missed payments, recent enquiries, active/completed tasks, optional self-reported score clearly labelled "Self-Reported"), top priority actions, and visual summaries.
- **Why the user needs it:** Immediate clarity on "Where do I stand right now, and what should I do first?"
- **Required input:** Persisted profile + latest analysis + action task states + progress snapshots.
- **Output:** KPI cards, Chart.js utilisation visual, risk indicator summary, quick links to simulator and action tracker.
- **Success metric:** Users reach key risk takeaway within 5 seconds of landing on dashboard.

### 3.3 Credit Utilisation Calculator
- **What it does:** Computes overall and optional per-account utilisation using `Utilisation = (Outstanding Balance / Total Credit Limit) × 100`, handles edge cases (zero credit limit, zero balance, >100% over-limit), maps to transparent educational bands, and computes exact rupee paydown required to reach 30% and 10% guidelines.
- **Why the user needs it:** Gives concrete, actionable rupee targets instead of vague advice.
- **Required input:** Outstanding balance(s) and credit limit(s).
- **Output:** Exact utilisation %, band label (`Optimal`, `Healthy`, `Elevated`, `High Risk`, `Over Limit`, or `No Revolving Limit`), rupee reduction needed to reach 30% and 10%, Chart.js Doughnut/Bar breakdown.
- **Success metric:** 100% mathematical accuracy across unit tests including edge cases.

### 3.4 Payment Behaviour Analysis
- **What it does:** Evaluates missed/late payments, current overdue status, and auto-pay/reminder habits to classify repayment discipline risk.
- **Why the user needs it:** Repayment history is a primary driver of lender trust; highlighting active overdues prevents compounding damage.
- **Required input:** Missed/late payment count (last 12 months), current overdue flag, auto-pay/on-time habit indicator.
- **Output:** Repayment risk status (`Low`, `High`, `Critical` in API; `Low` represents strong on-time history), factual summary explanation, and linked action items.
- **Success metric:** 100% of profiles with overdue or missed payments surface payment recovery as Priority #1 (`Critical` or `High`).

### 3.5 Credit Enquiry Analysis
- **What it does:** Evaluates recent hard enquiries in the last 6 months (`recent_enquiries_6m`: `0–2` Low, `3–4` Moderate, `5+` High) against transparent application-pacing heuristics and warns against credit clustering.
- **Why the user needs it:** Prevents users from inadvertently worsening their profile through repeated rejections or loan/card applications.
- **Required input:** Recent hard enquiries count, optional enquiry purpose notes.
- **Output:** Enquiry risk status (`Low`, `Moderate`, `High`), pacing guidance, and clear disclaimer distinguishing soft self-checks from hard lender pulls.
- **Success metric:** Users with 3+ recent enquiries consistently receive application-pause guidance.

### 3.6 Explainable Recommendation Engine
- **What it does:** Deterministic, rule-based Python engine that detects risk indicators and emits ranked recommendations. Each item exposes: `title`, `priority` (API lowercase: `critical` / `high` / `medium` / `low`; displayed Title Case in UI), `category`, `identified_issue`, `explanation` (exact rule & user value that triggered it), `recommended_action`, `expected_benefit` (qualitative — no fake score points), and `status`.
- **Why the user needs it:** Transparent reasoning builds trust and educates users rather than giving black-box directives.
- **Required input:** Structured credit profile & computed metrics.
- **Output:** Prioritised JSON list of recommendations + educational disclaimer.
- **Success metric:** Zero fake score-increase promises; 100% of rules covered by automated scenario unit tests.

### 3.7 Personalised Improvement Action Plan
- **What it does:** Converts recommendations into trackable improvement tasks stored in SQLite (`pending`, `in_progress`, `completed`). Supports filtering by priority/status and persists state across reloads.
- **Why the user needs it:** Turns insight into sustained financial follow-through.
- **Required input:** Generated recommendations + user task status updates (`PATCH /api/actions/<id>`).
- **Output:** Updated task list, live completion percentage (`X / Y completed`), and refreshed dashboard progress indicator.
- **Success metric:** ≥ 40% task interaction rate; 100% persistence across browser refreshes.

### 3.8 Credit Utilisation Simulator
- **What it does:** Interactive slider/input sandbox where users adjust hypothetical outstanding balance (paydown or new spend) and/or credit limit changes to instantly preview new utilisation %, risk band shift, and estimated rupee difference — **without mutating** their saved profile unless they explicitly choose to apply/re-save.
- **Why the user needs it:** Safe financial planning before deciding how much debt to pay down before the next billing/reporting cycle.
- **Required input:** Baseline profile balance & limit + hypothetical delta / target balance / target limit.
- **Output:** Before vs. After utilisation %, Chart.js comparison bar chart, risk band change indicator, rupee paydown delta, and qualitative educational note.
- **Success metric:** Instant client-side responsiveness (< 50 ms UI feedback) backed by exact formula parity with the backend.

### 3.9 Progress Tracking
- **What it does:** Stores dated `progress_history` snapshots whenever a profile is saved/re-analysed and tracks completed improvement tasks over time using Chart.js line/trend charts.
- **Why the user needs it:** Reinforces positive financial habits by visualising utilisation drops and task completion milestones over time.
- **Required input:** Historical snapshots created by `POST /api/profile` / `POST /api/analyze` and action updates.
- **Output:** Chronological timeline table + Chart.js trend chart (Utilisation % over time, Balance over time, Tasks Completed).
- **Success metric:** Every profile update appends a valid timestamped snapshot without overwriting prior history.

---

## 4. Functional & Non-Functional Requirements

### Functional Requirements (FR)
- **FR-01:** Users can create and update a credit profile without authentication barriers in the MVP.
- **FR-02:** Users can optionally load a **clearly labelled Sample/Demo Profile** to explore the app immediately.
- **FR-03:** System validates all inputs on **both** frontend and backend (no negative amounts, integer counts, sensible bounds).
- **FR-04:** System computes utilisation, risk indicators, and rupee paydown targets strictly on the backend (with simulator formula parity).
- **FR-05:** System generates prioritised, explainable recommendations using deterministic Python rules.
- **FR-06:** System preserves existing task completion status intelligently when regenerating unchanged rules, or clearly versions new analysis runs.
- **FR-07:** System records dated snapshots in SQLite to power progress trend charts.
- **FR-08:** System gracefully detects and reports backend unavailability (offering optional clearly labelled demo mode with a prominent banner rather than silent fake data).
- **FR-09:** Every view displays clear non-bureau / educational disclaimers.

### Non-Functional Requirements (NFR)
- **Performance:** API endpoints respond in `< 200 ms` locally on SQLite. Frontend initial render `< 1.5 s`.
- **Usability & Accessibility:** WCAG AA text contrast, semantic HTML labels, keyboard-focusable controls, clear inline error messages, responsive across desktop (`1280px+`), tablet (`768px`), and mobile (`375px`).
- **Reliability:** Zero unhandled exceptions; structured JSON error envelopes from Flask; React ErrorBoundary/fallback states.
- **Security & Privacy:** Parameterised SQLite queries only; no PAN/Aadhaar/card numbers accepted; strict CORS allowlist via environment variables; no personal financial values dumped in server logs.
- **Maintainability:** Clear separation of concerns (routes vs. validation vs. analysis engine vs. DB layer; reusable React components vs. API service layer).

---

## 5. User Stories & Acceptance Criteria

| ID | User Story | Key Acceptance Criteria |
| :--- | :--- | :--- |
| **US-01** | As a first-time user, I want to understand what CredPath does and does not do before entering data. | Welcome page states self-reported data model, zero bureau access claim, no PAN/Aadhaar required, and provides "Start My Profile" + "Try Sample Profile" actions. |
| **US-02** | As a borrower, I want to enter my credit limits, balances, missed payments, and enquiries with clear validation. | Submitting negative values, blank required fields, or non-numeric strings displays specific inline errors and blocks submission; valid data persists to SQLite and redirects to Dashboard. |
| **US-03** | As a high-utilisation user, I want to see my utilisation % and exactly how much I need to pay down to reach 30% and 10%. | Dashboard and Analysis show accurate `(balance/limit)×100` to 1 decimal place, exact ₹ paydown amounts, and a live Chart.js chart. Zero-limit profiles never show `NaN` or `Infinity`. |
| **US-04** | As a user with missed payments or multiple enquiries, I want honest, prioritised recommendations with reasons. | Recommendations are ordered Critical → High → Medium → Low; overdue/missed payments always rank above minor hygiene tips; each card shows Issue, Explanation, Action, and Qualitative Benefit (zero fabricated score jumps). |
| **US-05** | As a user following a recovery plan, I want to mark tasks as In Progress or Completed and keep that progress after refreshing. | `PATCH /api/actions/<id>` persists status in SQLite; UI updates completion counter and progress metrics immediately; reload preserves state. |
| **US-06** | As a planner, I want to test paying down ₹20,000 before actually paying to see the utilisation effect. | Simulator adjusts projected utilisation and risk band live without modifying saved DB records; clearly indicates projected vs. current values. |
| **US-07** | As a returning user, I want to track how my utilisation and balances change over time. | Saving updated profiles creates new timestamped entries in `progress_history`; Progress chart plots chronological actual data (or shows a helpful empty/single-point state if only 1 snapshot exists). |

---

## 6. End-to-End User Journey

```text
[Welcome Page]
   ├─► Clear Privacy & Non-Bureau Framing
   ├─► "Load Sample Profile" (labelled demo) OR "Enter My Profile"
   ▼
[Credit Profile Onboarding / Edit Form]
   ├─► Client-side validation ─► POST /api/profile ─► Server validation + SQLite persist
   ├─► Triggers POST /api/analyze (transparent rules engine + snapshot log)
   ▼
[Credit Health Dashboard]
   ├─► Summary KPIs, Utilisation Visual, Risk Flags, Top 3 Priority Actions
   ├─► Branch to [Detailed Analysis] (Utilisation, Payments, Enquiries breakdowns)
   ├─► Branch to [Recommendations] (Full explainable list + rule triggers)
   ├─► Branch to [Action Tracker] (PATCH /api/actions/<id> ─► updates completion & progress)
   └─► Branch to [Utilisation Simulator] (Safe before/after paydown modelling)
   ▼
[Progress Tracking & Re-Assessment]
   └─► User returns later ─► Updates profile ─► New snapshot appended ─► Trend chart updates
```

---

## 7. Edge Cases & Validation Rules

| Scenario | Expected System Behaviour |
| :--- | :--- |
| `total_credit_limit == 0` | Avoid division by zero; return `utilisation_pct: null`, status `NO_REVOLVING_LIMIT`, explain cleanly, and recommend reviewing profile completeness if balance > 0. |
| `outstanding_balance == 0` & `limit > 0` | Valid `0.0%` utilisation; status `OPTIMAL` (note: keeping account occasionally active/paid in full can be mentioned gently without pushing spend). |
| `outstanding_balance > total_credit_limit` | Valid **over-limit** case (`utilisation_pct > 100%`); **do not reject** — flag as `CRITICAL` risk indicator (`OVER_LIMIT`) with exact paydown required. |
| Negative monetary values or counts | Reject with `400 Bad Request` and clear field-level validation messages. |
| Missing required fields or wrong types | Reject with `400 Bad Request` listing exact invalid fields; frontend shows inline feedback. |
| `self_reported_score` outside `300–900` | Reject with `400 Bad Request` (when provided; optional field allows `null`). |
| Unfamiliar / disputed account flagged | Emit `CRITICAL` recommendation explaining how to verify and raise a dispute directly with the RBI-licensed bureau & lender. |
| Incomplete optional fields (no credit age / no accounts) | Analysis still runs cleanly; surfaces low-priority `INCOMPLETE_PROFILE` tip explaining what optional detail would sharpen guidance. |
| Healthy profile with zero risk flags | Show calm confirmation state + positive reinforcement + free annual bureau check reminder (no fake problems invented). |
| Backend offline during demo | Prominent banner: *"Offline Demo Mode — Backend unreachable. Displaying clearly labelled sample data."* Never silently disguise mock data as live DB records. |

---

## 8. MVP Scope vs. Future Enhancements

| Included in MVP (Phases 5–10) | Deferred to Future Versions |
| :--- | :--- |
| Single local workspace with profile editing & labelled sample data | Multi-user authentication (JWT/OAuth) & encrypted cloud hosting |
| Aggregate + optional account-level credit input | PDF Credit Information Report (CIR) parser (user-uploaded, client-side redacted) |
| Deterministic Python explainable rule engine | RBI Account Aggregator / licensed bureau API integration (requires regulatory partnership) |
| Persistent action tracker (`pending`/`in_progress`/`completed`) | Automated bill/EMI due-date notifications (email/WhatsApp/push) |
| Interactive utilisation paydown simulator | Multi-card avalanche/snowball payoff optimiser |
| SQLite progress snapshots & Chart.js trends | Longitudinal cohort insights & personalised milestone coaching |
| Full automated backend & rule unit tests | CI/CD pipeline, Docker Compose deployment, telemetry analytics |

---

## 9. Product Success Metrics (Review & Pilot Criteria)

1. **Functional Completeness:** All 9 core MVP features operational end-to-end against live Flask + SQLite persistence.
2. **Analytical Integrity:** 0% hardcoded calculation results; 100% unit test pass rate across edge cases.
3. **Ethical Compliance:** 0 fabricated score-increase numbers, 0 credit-mix loan prompts, 0 sensitive ID fields.
4. **UX Quality:** Clean responsive UI across desktop & mobile; zero dead buttons; clear loading/empty/error states.
5. **Engineering Clarity:** Clean git history, runnable locally in under 3 minutes following `README.md`.
