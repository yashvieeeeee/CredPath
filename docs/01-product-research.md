# Phase 1: Product Research & Problem Understanding — CredPath

> **Document Purpose:** Foundational fintech product research for **CredPath**, a prototype credit health and improvement platform built for the Product Engineer Intern assignment at Sure.
>
> **Transparency Note:** This document distinguishes **Verified Public Information** (sourced from TransUnion CIBIL and Reserve Bank of India public guidelines) from **Product Assumptions & Design Heuristics** (labelled explicitly throughout). Official credit bureau scoring algorithms are proprietary and are **not** reverse-engineered or invented here.

---

## 1. How Credit Scores Work in India (Focus: TransUnion CIBIL)

### Verified Public Facts
- **Four RBI-Licensed Credit Bureaus (CICs):** TransUnion CIBIL, Experian, Equifax, and CRIF High Mark.
- **CIBIL Score Range:** A three-digit numeric summary ranging from **300 to 900**, derived from the *Accounts* and *Enquiries* sections of an individual's Credit Information Report (CIR).
- **General Score Interpretation:** While each lender applies its own underwriting policy, TransUnion CIBIL notes that scores **above 700** are generally regarded as good, and scores **above 750** are widely viewed as strong for smoother loan and credit card approvals.
- **Free Annual Report Entitlement:** Under Reserve Bank of India (RBI) directives, every CIC must provide individuals with **one free full credit report (including score) per calendar year** without requiring a paid subscription. Checking one's own report is a **soft enquiry** and does not hurt the score.
- **Reporting Frequency Evolution (RBI Directives):**
  - Previously monthly.
  - Transitioned to **fortnightly** reporting effective **January 1, 2025** (15th and month-end).
  - Updated under RBI's *Credit Information Companies Amendment Directions* to **four-times-a-month (weekly-style) reporting** effective **July 1, 2026** — reference dates on the **9th, 16th, 23rd, and last day** of each month. Incremental changes are reported within 4 calendar days for interim dates, and full files by the 5th of the next month for month-end.
  - *Implication:* Repayments, closures, and hard enquiries reflect noticeably faster than before, though updates are still not instantaneous due to lender logging and bureau ingestion lag.

### Proprietary Algorithm Disclaimer (Important)
- TransUnion CIBIL **does not publish exact percentage weights** for its scoring factors.
- Popular online charts claiming fixed weights (e.g., "35% payment history / 30% utilisation") are **US FICO heuristics**, not official Indian CIBIL formulas.
- Credit factors **do not carry equal weight**; repayment discipline and credit utilisation are consistently described by bureaus as high-impact drivers relative to mix and enquiries, but exact formulas vary by bureau model, score version, and borrower segment.

---

## 2. Key Credit Profile Factors

| Factor | What It Represents | Bureau-Verified Direction | CredPath Handling (Product Assumption) |
| :--- | :--- | :--- | :--- |
| **Payment History** | On-time vs. delayed, overdue, or missed credit card bills and loan EMIs; defaults, settlements, or write-offs. | Consistently paying on time supports creditworthiness; delays and defaults heavily hurt scores. | Treated as **highest-priority behavioural indicator**. Any missed/overdue flag triggers an immediate critical-priority recommendation. |
| **Credit Utilisation** | Ratio of revolving credit balances used relative to total revolving credit limit (`Outstanding / Limit × 100`). | Frequently using a high share of available limits signals credit stress / dependency and can negatively affect scores. | Computed transparently both overall and per-account. Heuristic thresholds (`<10%` optimal, `10–30%` healthy, `30–50%` elevated, `>50%` high risk, `>100%` over-limit) are **clearly labelled educational guidelines**, not official bureau cutoffs. |
| **Credit Age (Duration)** | Age of oldest open account and duration of active credit track record. | Older, well-managed accounts demonstrate stability over time. | Captured as optional context (months/years). CredPath advises keeping fee-free older cards active responsibly rather than impulsively closing them. |
| **Credit Mix** | Balance between secured loans (home, auto, gold) and unsecured credit (personal loans, credit cards). | A balanced mix is viewed favourably alongside repayment discipline. | **Crucial ethical constraint:** CredPath **never** recommends taking an unnecessary loan simply to "improve credit mix." Mentioned only as educational context. |
| **Recent Credit Enquiries** | Hard enquiries triggered when a lender pulls a CIR after a loan or credit card application. | Multiple applications in a short span suggest credit hunger and negatively affect scores. | Flagged using transparent frequency heuristics (e.g., 3+ recent enquiries in 90 days or 5+ in 12 months triggers guidance to space out applications). |

---

## 3. Common Reasons Individuals Have Poor Credit Scores

1. **Missed or Late Payments:** Forgetting card due dates, insufficient funds on auto-debit dates, or prioritising minimum-due while missing subsequent EMIs.
2. **Sustained High Credit Utilisation:** Relying heavily on a single low-limit credit card for monthly expenses, pushing balances past 50–80% of limit even when paid off after the statement generation date.
3. **Rapid Application Clustering ("Credit Hunger"):** Applying to multiple personal loan or credit card apps after one rejection, triggering cascading hard enquiries.
4. **Minimum-Due Trap & Revolving Interest:** Paying only the minimum amount due keeps accounts technically current in some cases, but drives compounding interest and persistently elevated utilisation.
5. **Unrecognised Accounts or Reporting Errors:** Outdated lender statuses (paid loan still showing overdue), duplicate accounts, or fraudulent/unfamiliar accounts listed in the CIR.
6. **Loan Settlements vs. Closures:** Negotiating a "settled" status instead of closing a debt in full leaves an adverse remark that weighs on lender trust.
7. **Thin File / Early Missteps:** First-time borrowers with no history (NH/NA) who take a high-APR instant loan or card and miss an early payment.

---

## 4. Problems Users Face When Trying to Improve Their Creditworthiness

- **Opaque Score Changes:** Users see a number drop (e.g., 742 → 698) without knowing *which specific habit* caused it or which action actually matters most.
- **Conflicting & Myth-Heavy Advice:** Social media and generic blogs mix US FICO advice with Indian CIBIL reality, or encourage counterproductive hacks (e.g., "close all old cards", "take a personal loan to boost mix").
- **Aggressive Cross-Selling Under the Guise of Help:** Many credit-score apps monetise by immediately pushing new credit cards, pre-approved loans, or paid "score booster" subscriptions — ironically increasing hard enquiries for already stressed users.
- **No Safe "What-If" Exploration:** Users don't know how much paying down ₹15,000 vs. ₹40,000 changes their utilisation ratio before committing cash.
- **Lack of Structured Follow-Through:** Knowing "lower your utilisation" is vague; users need a concrete, prioritised checklist and a way to record progress over time.
- **Fear & Distrust Around Data Sharing:** Many users hesitate to upload PAN, Aadhaar, or grant SMS/email read permissions just to understand basic credit habits.

---

## 5. Existing Solutions & Their Limitations

| Category | Representative Examples (India) | Strengths | Key Limitations |
| :--- | :--- | :--- | :--- |
| **Bureau Portals** | TransUnion CIBIL, Experian, Equifax, CRIF High Mark | Authoritative raw CIR, legal dispute portal, free annual report. | Dense PDF reports; basic static tips; paid plans often required for frequent monitoring; little interactive habit planning. |
| **Marketplace / Lead-Gen Apps** | Paisabazaar, BankBazaar, Wishfin | Free score tracking; convenient access. | Heavily ad-driven; strong incentive to cross-sell loans/cards even when users should pause applications. |
| **Credit Card & Payments Apps** | CRED, Paytm, PhonePe, OneScore | Clean UI; convenient bill payment and reminders; occasional score views. | Either optimised for prime cardholders (`750+`) or focused on payment rewards rather than step-by-step recovery & education for stressed/rebuilding profiles. |
| **Generic Blogs / YouTube** | Personal finance articles, influencers | Accessible language; free. | Unpersonalised; mixes US FICO myths with Indian rules; no calculation or progress tracking. |

*(Note: Feature descriptions reflect general market positioning as commonly understood — specific app features evolve frequently.)*

---

## 6. Product Opportunities for CredPath

1. **Zero-Conflict Guidance:** Pure educational clarity with zero loan/card push ads — turning user trust into a core differentiator.
2. **Explainable Self-Reported Health Assessment:** Users enter simple aggregate or account-level figures **without sharing PAN/Aadhaar/bank logins**, eliminating onboarding friction and privacy anxiety.
3. **Interactive Utilisation Simulator:** Hands-on balance paydown exploration turning abstract advice ("lower utilisation") into concrete rupee targets.
4. **Prioritised Action Plan & Habit Loop:** Translates diagnostics into ranked, trackable tasks with clear "Why this matters" explanations.
5. **Myth-Busting Guardrails:** Explicitly warns against common traps (taking unnecessary loans for mix, closing old fee-free cards, stacking hard enquiries).

---

## 7. Primary Target Audience & User Personas

**Primary Target Audience:** Salaried and self-employed Indian adults aged **21–38** who have at least one active credit card or loan, have checked (or suspect) a suboptimal credit profile, and want trustworthy, jargon-free steps to build healthier credit habits over 3–12 months.

### Persona 1: Aarav — The Over-Utilising Early-Career Professional
- **Profile:** 24, Software Analyst in Bengaluru, earning ₹65,000/month. 1 credit card (`₹60,000` limit) with `₹46,000` typical balance (`76.7%` utilisation).
- **Goals:** Qualify for a higher-limit card and an education/two-wheeler loan within 12 months.
- **Pain Points:** Pays full bill after statement generation so thinks everything is fine; doesn't realise high statement-date utilisation affects reported balance.
- **CredPath Fit:** Utilisation breakdown + Simulator shows exact rupee paydown needed to bring utilisation below 30% (`₹28,000` reduction) and 10% (`₹40,000` reduction).

### Persona 2: Meera — The Recovery-Stage Freelancer
- **Profile:** 31, Product Designer in Pune, variable monthly income. Missed 2 EMIs during a slow client quarter 8 months ago; applied for 4 credit cards/BNPL lines seeking liquidity.
- **Goals:** Rebuild lender trust and qualify for a home loan co-application in 18–24 months.
- **Pain Points:** Overwhelmed by guilt and contradictory advice; tempted to apply for more credit to "offset" the bad history; distrustful of apps asking for PAN + SMS access.
- **CredPath Fit:** Non-judgmental recovery plan prioritising overdue clearance & auto-pay setup first, freezing new hard enquiries, and tracking consecutive clean months privately.

### Persona 3: Rohan — The Confused Healthy-to-Strong Optimiser
- **Profile:** 28, Operations Manager in Mumbai. 2 credit cards (`₹3,00,000` combined limit), 100% on-time payments, 18% utilisation, 3-year credit age, 1 recent enquiry.
- **Goals:** Maintain strong financial hygiene ahead of a major home loan and ensure no hidden reporting errors exist.
- **Pain Points:** Apps keep pushing pre-approved loans saying "improve credit mix"; unsure whether he should close his oldest unused card or check other bureaus.
- **CredPath Fit:** Confirms healthy habits with zero false alarms, reminds him to check his free annual report on all four RBI-licensed bureaus, and cautions against unnecessary loans.

---

## 8. Product Strategy Summary

### Core Problem Statement
Indian credit users often receive a single three-digit score without transparent explanations, actionable priorities, or unbiased tools — forcing them to rely on confusing advice or ad-driven apps that promote new credit products rather than healthier repayment habits.

### Key User Pain Points
1. *Opacity:* Don't know which habit is hurting them most.
2. *Action paralysis:* Advice is generic ("improve utilisation") instead of quantified and ranked.
3. *Misaligned incentives:* Existing apps profit from enquiries and loan disbursals.
4. *Privacy friction:* High barrier to sharing PAN/Aadhaar/SMS just to learn.
5. *No habit loop:* No simple way to simulate paydowns and track completed improvements.

### Product Value Proposition
> **CredPath** turns self-reported credit habits into an explainable risk breakdown, an interactive utilisation simulator, and a prioritised, privacy-first action plan — without requesting sensitive IDs or pushing unnecessary credit products.

### Key Differentiators
- **Explainability first:** Every insight cites the exact user metric and transparent rule that triggered it.
- **Privacy by design:** Zero PAN, Aadhaar, full card numbers, or bureau credentials required.
- **Zero predatory cross-sell:** Never recommends taking loans for credit mix or stacking enquiries.
- **Actionable simulation:** Quantifies balance-paydown targets in real rupees (`₹`) instead of vague advice.
- **Honest boundaries:** Clearly states it uses self-reported data and makes no promised score-increase claims.

### Measurable Success Metrics (Product Assumptions / MVP Targets)

| Category | Metric | Target (Pilot / Evaluation Benchmark) |
| :--- | :--- | :--- |
| **Activation** | % of visitors completing initial profile submission & receiving analysis | ≥ 65% |
| **Comprehension** | % of users interacting with at least one recommendation explanation | ≥ 70% |
| **Simulator Utility** | % of high-utilisation profiles testing a paydown scenario | ≥ 50% |
| **Action Adoption** | % of users marking ≥ 1 improvement task completed within session/week | ≥ 40% |
| **Trust / Safety** | Zero sensitive identifiers collected; 100% disclaimer visibility | 100% |
| **Return Habit** | % of active profiles logging ≥ 2 historical progress snapshots | ≥ 35% (over 30 days) |
