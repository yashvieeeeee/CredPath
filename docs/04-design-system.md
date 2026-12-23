# Phase 4: UI/UX Design & Design System — CredPath

> **Design Philosophy:** Calm, editorial financial wellness. Warm ivory surfaces, muted sage green accents, deep charcoal ink, subtle hairline borders, generous whitespace, and zero hype — built to feel trustworthy for stressed borrowers, not like a flashy trading app or generic AI dashboard.

---

## 1. Colour Palette (Hex Codes)

| Token Name | CSS Variable | Hex | Usage |
| :--- | :--- | :--- | :--- |
| **Warm Ivory** | `--bg-canvas` | `#F7F5F0` | Primary page background |
| **Paper White** | `--bg-surface` | `#FFFFFF` | Cards, form containers, modals |
| **Soft Parchment** | `--bg-subtle` | `#EFECE5` | Secondary panels, hover backgrounds, table headers, disclaimer strips |
| **Charcoal Ink** | `--text-primary` | `#1F2421` | Headings, primary values, key copy |
| **Slate Warm Grey** | `--text-secondary` | `#525954` | Body descriptions, labels, axis text |
| **Muted Stone** | `--text-muted` | `#747B76` | Captions, hints, placeholder text |
| **Muted Sage** | `--accent-primary` | `#4F6F61` | Primary CTAs, active nav indicator, optimal chart segments, focus rings |
| **Sage Deep** | `--accent-hover` | `#3E594D` | Primary CTA hover / active state |
| **Sage Mist** | `--accent-tint` | `#E4ECE7` | Soft badge fills, active nav backgrounds, positive callouts |
| **Hairline Border** | `--border-subtle` | `#E2DDD3` | Card outlines, dividers, inputs |
| **Strong Border** | `--border-strong` | `#CBC4B7` | Active/hover input borders |
| **Semantic — Healthy** | `--status-good` | `#3F6B57` / `#E4EFE9` | Optimal/Healthy utilisation, completed tasks |
| **Semantic — Caution** | `--status-warn` | `#9A6B27` / `#FBF2E1` | Elevated utilisation (`30–50%`), moderate enquiries, in-progress |
| **Semantic — High Risk** | `--status-risk` | `#A64B3C` / `#F9EAE7` | High/over-limit utilisation, missed/overdue payments, critical alerts |
| **Semantic — Neutral Info** | `--status-info` | `#4B6478` / `#E8EEF2` | Incomplete profile hints, educational disclaimers |

*Contrast Note:* Primary text `#1F2421` on `#F7F5F0` achieves **>14:1** contrast; `#FFFFFF` on `#4F6F61` achieves **>5.5:1** contrast (WCAG AA compliant).

---

## 2. Typography Scale

- **Font Family:** `Inter` (loaded cleanly via Google Fonts with system fallback: `Inter, system-ui, -apple-system, sans-serif`).
- **Tabular Numerals:** All currency amounts (`₹`), percentages, and credit metrics apply `font-variant-numeric: tabular-nums` so numbers align crisply in cards, sliders, and tables.

| Style | Size / Line Height | Weight | Tracking | Usage |
| :--- | :--- | :--- | :--- | :--- |
| Display | `2.25rem / 2.6rem` (36px) | `600` SemiBold | `-0.02em` | Welcome headline |
| Page Title | `1.625rem / 2.1rem` (26px) | `600` SemiBold | `-0.015em` | Main page headings |
| Section Heading | `1.125rem / 1.5rem` (18px) | `600` SemiBold | `-0.01em` | Card titles, subsections |
| KPI Figure | `1.875rem / 2.2rem` (30px) | `600` SemiBold | `-0.02em` | Utilisation %, task count, paydown |
| Body | `0.9375rem / 1.5rem` (15px) | `400` Regular | `0` | Paragraphs, explanations |
| UI Label | `0.8125rem / 1.2rem` (13px) | `500` Medium | `0.01em` | Form labels, nav links, buttons |
| Micro / Badge | `0.75rem / 1rem` (12px) | `500` Medium | `0.02em` | Status pills, captions, footnotes |

---

## 3. Spacing, Radii & Elevation

- **Base Grid:** `4px` base unit (`4, 8, 12, 16, 20, 24, 32, 40, 48, 64`).
- **Card Padding:** `24px` desktop, `16px` mobile.
- **Section Gap:** `24px` between cards/grids, `32px` between page sections.
- **Max Content Width:** `1160px` centred within the main content area so lines remain comfortably scannable.
- **Border Radius:** Cards `12px`, Buttons & Inputs `8px`, Badges/Pills `9999px`.
- **Elevation:** Restrained — crisp `1px solid #E2DDD3` border paired with barely perceptible shadow `0 1px 3px rgba(31, 36, 33, 0.04)`. No heavy drop shadows or glowing borders.

---

## 4. Core Component Styles

- **Primary Button:** `#4F6F61` fill, `#FFFFFF` text, `8px` radius, `10px 18px` padding, subtle darken on hover (`#3E594D`), 2px sage focus ring, disabled opacity `0.55` with inline spinner when submitting.
- **Secondary Button:** Transparent / `#FFFFFF` fill, `1px solid #CBC4B7`, `#1F2421` text, hover `#EFECE5`.
- **Ghost / Link Button:** `#4F6F61` text, subtle underline on hover.
- **Text / Number Inputs:** `#FFFFFF` fill, `1px solid #E2DDD3`, clear `₹` prefix or `%` suffix adornment where relevant, focus border `#4F6F61` + ring `rgba(79, 111, 97, 0.15)`, inline error border `#A64B3C` with helper text directly below.
- **Cards:** White `#FFFFFF` surface on `#F7F5F0` canvas, `1px solid #E2DDD3`. Never nest heavy cards inside heavy cards (use subtle `#EFECE5` tint wells or hairline dividers inside).
- **Status Badges:** Soft tinted backgrounds (Sage Mist, Amber Mist, Terracotta Mist) with darker accessible text — never garish neon pills.
- **Disclaimer Strip:** Subtle `#EFECE5` bar with thin left border `#4F6F61` or `#747B76`, concise calm text confirming self-reported data only.

---

## 5. Navigation System

- **Desktop (`≥ 1024px`):** Fixed left sidebar (`240px` wide, `#FCFAF6` or `#F2EFE9` surface with right hairline border `#E2DDD3`):
  - Brand lockup: **CredPath** wordmark + minimal sage geometric mark (SVG path, no emoji).
  - Nav items with crisp Lucide icons:
    1. Overview (Dashboard)
    2. Profile Input
    3. Credit Analysis
    4. Recommendations
    5. Action Tracker
    6. Utilisation Simulator
  - Bottom sidebar footer: Demo/Live data status pill + concise "Self-reported only" note + link back to Welcome.
- **Mobile / Tablet (`< 1024px`):** Compact top bar with CredPath wordmark + hamburger drawer toggle (clean slide-over nav), zero horizontal overflow.

---

## 6. Chart.js Styling Guidelines

- **Doughnut (Utilisation Ratio):** Thin crisp ring (`cutout: '74%'`), sage green `#4F6F61` for healthy, amber `#B8863B` for elevated (`30–50%`), muted terracotta `#A64B3C` for high/over-limit (`>50%`), warm sand `#EAE6DC` for remaining limit. Rounded ends disabled for clean precision. Centre readout displays exact `%` in tabular numerals.
- **Bar Chart (Current vs. Simulated / Per-Account Utilisation):** Max bar thickness `44px`, top corner radius `6px`, horizontal dashed `#E2DDD3` gridlines only, reference line annotation at `30%` guideline where helpful.
- **Line Chart (Progress History Trend):** `2px` smooth stroke (`tension: 0.25`) in `#4F6F61`, subtle sage tint fill (`rgba(79, 111, 97, 0.08)`), clean circular data markers (`radius: 4`), tooltips in `#1F2421` charcoal card with formatted `₹` / `%` values.
- **Accessibility:** Every chart sits alongside a crisp text summary of the exact key figure so insights never rely solely on colour.

---

## 7. Responsive Breakpoints

- **Mobile:** `< 640px` (1-column stacked grids, bottom-safe spacing, scrollable filter pills)
- **Tablet:** `640px – 1023px` (2-column KPI cards, slide-over navigation drawer)
- **Desktop:** `1024px – 1279px` (persistent `240px` sidebar + 2–3 column card grids)
- **Wide Desktop:** `≥ 1280px` (centred `1160px` canvas for optimal reading density)

---

## 8. Screen-by-Screen Design Specification

### Screen 1: Welcome / Landing Page (`/`)
- **Layout:** Clean centred editorial container (no noisy sidebar clutter) with subtle top nav (brand wordmark + "Open Dashboard" if profile exists). Two-column hero on desktop: Left = concise headline, value proposition, primary CTA (`Build My Credit Profile`) & secondary CTA (`Explore Sample Profile`). Right = minimalist structured preview card explaining the 3 core pillars (Analyse, Simulate, Track). Below hero: calm 3-column Trust Strip (*No PAN or Aadhaar*, *Explainable Rules*, *Zero Loan Ads*) + explicit disclaimer footer.
- **Interactions:** Primary navigates to `/profile`; Secondary calls `POST /api/profile/demo` (labelled demo) and navigates to `/dashboard`.
- **Empty / Loading / Error States:** Loading spinner on demo CTA while seeding; clear inline error banner if backend is unreachable with option to open labelled offline demo mode.

### Screen 2: Credit Profile Onboarding / Edit (`/profile`)
- **Layout:** Single focused column (`max-width: 720px`) broken into 3 clean sections with hairline dividers:
  1. *Basics & Self-Reported Score* (Display Name, optional Self-Reported Score 300–900 with disclaimer hint, Oldest Account Age in months).
  2. *Revolving Credit & Balances* (Total Credit Limit ₹, Outstanding Balance ₹, live computed preview readout, optional expandable "Add Individual Cards/Accounts" helper that auto-sums totals).
  3. *Repayment & Enquiries* (Missed/Late payments in last 12m, Currently Overdue toggle, Recent Hard Enquiries in last 6m, Unfamiliar Account toggle, Auto-pay Habit toggle).
- **Interactions:** Live client-side validation + instant utilisation preview bar; "Save & Analyse Profile" primary CTA; "Reset to Sample Data" subtle secondary button.
- **Empty / Loading / Error States:** Clean blank defaults for new users with clear example placeholders (e.g., `e.g., 100000`); button shows "Analysing profile…" disabled state during submit; field-level error messages + top summary alert on API `400`/`500`.

### Screen 3: Credit Health Dashboard (`/dashboard`)
- **Layout:**
  - Page header with greeting, active profile label, "Demo Data" badge (only when `is_demo`), and "Update Profile" button.
  - Row 1 (4 KPI Cards): **Credit Utilisation** (`%` + band badge), **Total Outstanding** (`₹` of `₹` limit), **Self-Reported Score** (or "Not provided" — clearly labelled), **Action Plan Progress** (`X/Y done` + slim progress bar).
  - Row 2 (2-col asymmetric grid: 5/7): Left = Utilisation Doughnut Card with exact paydown targets (`To 30%` / `To 10%`); Right = Top Priority Recommendations (up to 3 compact explainable cards + "View All" link).
  - Row 3: Quick Actions / Factor Status strip (Payment History, Enquiries, Profile Completeness) + link to Progress Trend chart when snapshots exist.
- **Interactions:** Click recommendation to inspect full rationale or navigate to Action Tracker; click "Simulate Paydown" to jump to `/simulator`.
- **Empty / Loading / Error States:** If no profile saved → calm Empty State card guiding user to `/profile` or Sample Profile. Skeleton placeholders matching exact card dimensions while fetching. Error banner with "Retry" button.

### Screen 4: Detailed Credit Analysis (`/analysis`)
- **Layout:** Header with "Re-run Analysis" button and last-analysed timestamp.
  - 3 structured analytical sections:
    1. **Credit Utilisation Analysis:** Formula card (`Balance ÷ Limit × 100`), Chart.js Bar Chart (per-account when provided, or aggregate vs. 30%/10% benchmarks), exact rupee paydown table.
    2. **Payment Behaviour & Enquiries:** Side-by-side status cards with factual counts, risk badges, educational context on RBI reporting cadence (up to 4 times/month) and hard vs. soft enquiry difference.
    3. **Progress Over Time:** Chart.js Line Chart tracking saved utilisation % and balance snapshots + compact snapshot history table.
- **Interactions:** "Re-run Analysis" triggers `POST /api/analyze` and updates timestamp/snapshots.
- **Empty / Loading / Error States:** Zero-limit account shows explanatory card (never `NaN%`). Single snapshot displays a clear note: *"Log another profile update later to view trend movement."*

### Screen 5: Personalised Recommendations (`/recommendations`)
- **Layout:** Header + summary filter chips (`All`, `Critical`, `High`, `Medium`, `Low`). Vertical stack of detailed **Recommendation Cards** ordered strictly by priority rank.
- **Card Anatomy:** Priority badge + Category label + Title → **Identified Issue** (user's exact metric) → **Why It Matters / Trigger Rule** (transparent explanation) → **Recommended Action** (concrete step) → **Expected Behavioural Benefit** (qualitative only — no score promises) → Status selector (`Pending` / `In Progress` / `Completed`).
- **Interactions:** Client-side filter chips (or query param sync), inline task status update hitting `PATCH /api/actions/<id>` with instant feedback.
- **Empty / Loading / Error States:** Healthy profile with zero risks shows reassuring Sage Mist confirmation card + educational reminders (check 4 free annual bureau reports, maintain habits).

### Screen 6: Improvement Action Tracker (`/actions`)
- **Layout:** Summary progress header (horizontal sage progress bar showing `% completed`, counts for Pending / In Progress / Completed). Clean filter tabs (`All`, `Pending`, `In Progress`, `Completed`). Focused checklist table/cards where each task allows status toggling and saving an optional personal note (e.g., *"Paid ₹15,000 on 24 Dec"*).
- **Interactions:** Instant optimistic update backed by `PATCH /api/actions/<id>`; rollback + toast error if request fails; optional inline note save.
- **Empty / Loading / Error States:** Empty tab state (e.g., *"No completed tasks yet — start with your highest-priority item"*). Subtle save indicator on note updates.

### Screen 7: Credit Utilisation Simulator (`/simulator`)
- **Layout:** Two-column interactive workbench:
  - Left (**Controls**): Baseline summary pill, Slider + numeric input for **Simulated Balance (`₹`)** (with quick preset buttons: *Current*, *Target 30%*, *Target 10%*, *Paid Off ₹0*), Slider + numeric input for **Simulated Credit Limit (`₹`)**, plus "Reset" button.
  - Right (**Live Projection**): Big Before → After comparison (`76.7% High Risk` → `28.3% Healthy`), Chart.js grouped Bar Chart comparing Current vs. Simulated utilisation against the 30% guideline, calculated cash paydown required (`₹`), and calm educational note explaining statement-date reporting.
- **Interactions:** Instant real-time calculations mirroring backend formula verbatim. Prominent note: *"Simulation only — does not change your saved profile."* Optional button: "Use These Values in Profile Form" (navigates to `/profile` pre-filled for explicit user save).
- **Empty / Loading / Error States:** Works even with no saved profile by starting from a clearly labelled editable baseline (`₹1,00,000` limit / `₹50,000` balance) so any visitor can explore immediately.


---

## 9. Addendum: Annotated Statement & Visual-First Rules

The implemented UI uses the **annotated statement** direction:
- **Palette:** Paper `#F7F8F6`, Ink `#172033`, Rule lines `#C9CFD8`/`#DFE3E9`, Annotation blue `#2447B3`, Correction red `#B3362B` (urgent items only), Highlighter `#F2E46B` (one key number per screen).
- **Typography:** `Newsreader` for headings, explanations, and italic margin commentary; `Schibsted Grotesk` for UI and right-aligned tabular data (`tabular-nums`).
- **Data visuals first (SVG + CSS, Chart.js for history):**
  - **Utilisation ruler** (Analysis & Simulator): horizontal `0–100%+` scale with `10%` and `30%` marked, sliding current marker, rupee paydown brackets, and over-limit extension past `100%`.
  - **Account strips** (Analysis & Simulator): one bar per account, outer length proportional to limit, inner fill proportional to balance, sorted highest utilisation first.
  - **Priority timeline** (Recommendations): ordered Critical to Low with SVG lines connecting each action to the exact ledger figure that triggered it.
  - **Progress history** (Progress): Chart.js line chart of saved snapshots with dashed `30%` and `10%` lines, real change notes between snapshots, and a plain explanation when fewer than two snapshots exist.
- **Motion (only in response to user actions or single initial settle, `150–400ms`, respects `prefers-reduced-motion`):**
  - Ruler marker slides once on load and tracks Simulator sliders live.
  - Simulator counts rupee figures smoothly and draws a highlighter stroke when crossing `30%` or `10%`.
  - Selecting a recommendation highlights its source figure and draws the SVG connector line.
  - Completing a task applies a pen-like strike-through across its title.


---

## 10. Addendum: Five-Item Navigation & First-Time Clarity

- **Navigation (5 items):** `Home` (`/`), `My numbers` (`/profile`), `Where I stand` (`/analysis`), `Action plan` (`/actions` — containing **Recommendations** and **Improvement tracker** views), and `Progress` (`/progress`).
  - **Desktop (`>= 768px`):** flat horizontal top bar with active underline in `#2447B3`.
  - **Mobile (`< 768px`):** fixed labelled bottom navigation bar showing all 5 items.
  - **Simulator (`/simulator`):** opened contextually from **Where I stand** and from any paydown recommendation. Legacy routes (`/recommendations`, `/actions`, `/simulator`, `/profile`, `/analysis`, `/progress`) remain fully functional.
- **Clarity rules:**
  - Each page answers **one plain question in its heading**, showing the answer and its visual first; supporting tables/details expand on request.
  - Plain-word explanations for **utilisation** (*how much of your credit limit you are currently using*) and **hard enquiry** (*a lender check when you apply for a new card or loan — checking your own report does not count*) appear right where those terms are used.
  - **Action plan** shows the **top 3 actions first**, with a `Show all` toggle.
  - **My numbers** uses a **3-step form** with progress indicator, examples, inline errors, and preserved input when moving back and forth.
  - **First visit** offers two clear choices: `Try a sample profile` (clearly labelled demo data) or `Enter my numbers`.
  - **No profile saved:** other pages explain clearly what is needed and link straight to **My numbers**.
  - **One clear next step** closes every page (e.g., `See your action plan`).


---

## 11. Addendum: Purposeful Colour System & WCAG Contrast Verification

Every colour carries a single meaning, applied as large flat blocks with **zero gradients** and always paired with explicit text labels or stripe patterns:

- **Base:** Paper `#F7F8F6`, Ink `#172033`, Rules `#C9CFD8`.
- **Brand & Actions:** Cobalt `#2447B3` (navigation, buttons, links, solid summary block at top of Home).
- **Utilisation zones (ruler & account bars):** Green `#1F7A4D` (`≤10%`), Teal `#12857F` (`>10–30%`), Marigold `#F2A93B` (`>30–100%`), Red `#B3362B` + diagonal white stripe pattern (`>100%`).
- **Simulator ("what if"):** Violet `#6B3FA0` (kept strictly distinct from saved cobalt figures).
- **Highlighter:** `#F2E46B` (one key figure per screen, always ink text).

### Verified WCAG 2.1 Contrast Ratios

| Pair | Hex Foreground / Background | Ratio | Result |
| :--- | :--- | :--- | :--- |
| Ink on paper | `#172033` / `#F7F8F6` | `15.27:1` | PASS AA / AAA |
| White on cobalt | `#FFFFFF` / `#2447B3` | `7.99:1` | PASS AA / AAA |
| Cobalt on paper | `#2447B3` / `#F7F8F6` | `7.50:1` | PASS AA / AAA |
| White on green | `#FFFFFF` / `#1F7A4D` | `5.32:1` | PASS AA |
| White on teal (graphic zone) | `#FFFFFF` / `#12857F` | `4.48:1` | AA-large only — small text uses `#0E756F` |
| Ink on marigold | `#172033` / `#F2A93B` | `8.14:1` | PASS AA / AAA |
| White on red | `#FFFFFF` / `#B3362B` | `6.04:1` | PASS AA |
| Red on paper | `#B3362B` / `#F7F8F6` | `5.67:1` | PASS AA |
| White on violet | `#FFFFFF` / `#6B3FA0` | `7.38:1` | PASS AA / AAA |
| Violet on paper | `#6B3FA0` / `#F7F8F6` | `6.93:1` | PASS AA |
| Ink on highlighter | `#172033` / `#F2E46B` | `12.46:1` | PASS AA / AAA |
| Muted ink on paper | `#4D586B` / `#F7F8F6` | `6.74:1` | PASS AA |


---

## 12. Addendum: Plain-Language Links (No Visible Codes)

- All visible `L1`–`L11` and `A1`–`An` codes and internal terms (`ledger`, `cross-reference`) are removed from rendered text, tooltips, and screen-reader labels. Internal anchor IDs remain solely in code/URL hashes.
- **Where I stand:** figures use plain names only; each action triggered by a figure appears by name as `"What to do: <action>"`. Figures with no actions show no link.
- **Action plan:** actions are numbered `1, 2, 3…` by priority. Under each appears a plain sentence (`"Because your utilisation is 76.7%"`) and a `"See this figure"` link.
- **Jump feedback:** clicking either link smoothly scrolls the target into view, highlights it briefly (`~2.6s`, instant under `prefers-reduced-motion`), and displays a **`Back to …`** link to return to where the user came from.
