# Loop Alpha v2 — Document-driven sustainability intelligence

![Loop Alpha v2 banner — Circular Economy & Sustainability Intelligence for Business](docs/banner.png)

[![License: MIT](https://img.shields.io/badge/License-MIT-12C7C4.svg)](LICENSE)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-064E50.svg)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-0B7285.svg)](tsconfig.json)
[![Local-first](https://img.shields.io/badge/data-local--first%20%C2%B7%20no%20OCR-A8E600.svg)](#the-honesty-contract)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-F07867.svg)](CONTRIBUTING.md)

Loop Alpha v2 is a self-contained Next.js prototype that turns a company's
**ordinary business documents** (bills, invoices, registers, permits, logs)
into environmental & financial intelligence — a GHG inventory, resource
footprint, cost picture, compliance readiness and a simulation of improvement
opportunities — while staying **honest** about every number's provenance.

It is designed for Circular Economy & Sustainability Intelligence: you supply
the evidence, the tool does the arithmetic — and never the invention.

---

## Repository guide

| Document | What's inside |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Architecture decision records — five layers, single GHG engine, dual Scope 2 rule, idempotency, honesty contract |
| [docs/screenshots/](docs/screenshots) | Real captures of the running app used throughout this README |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Local setup, coding conventions, and pull-request checklist |
| [SECURITY.md](SECURITY.md) | Local-first threat model and how to report a vulnerability |
| [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) | Contributor Covenant 2.1 |
| [CHANGELOG.md](CHANGELOG.md) | Release history |
| [LICENSE](LICENSE) | MIT © 2026 Gerald Mazise |

---

## Run it

The easy way on Windows: **double-click `Launch Loop Alpha.bat`** (in this
folder). First run installs the dependencies; it then starts the server in its
own window, waits for the app to answer and opens your browser at
http://localhost:3456. If the app is already running it just opens the browser;
if a stale process is left holding the port it clears only that process (it
asks first if the process isn't one of this app's). Close the
"Loop Alpha dev server" window to stop. Tip: right-click the launcher →
*Send to → Desktop (create shortcut)* for a one-click desktop icon.

Or, from a terminal:

```bash
npm install
npm run dev          # serves on http://localhost:3456
```

Then either:

- **Full demo** (landing page) — loads a pre-approved *synthetic* company
  (Mavambo Foods, food processor, Zimbabwe) with a realistic document pack,
  deliberate reconciliation conflicts, and a ready-made dashboard. Clearly
  badged "Demo data — synthetic" everywhere. It includes one true story:
  **October electricity is 26,900 kWh — a compressor fault the demo lets you
  chase** end-to-end (insight → task → owner → outcome), not a data error.
- **Starter samples** — a compact three-month synthetic activity seed for
  *any* of the 7 industries (choose one in the landing-page control).
  Enough to see the engine work; never presented as a complete dataset.
- **Create a new company project** — pick one of 7 industries (Food
  Processing, General Manufacturing, Agriculture, Mining, Logistics,
  Hospitality, Retail). Each shapes its own document checklist. The profile
  step also asks **which institutional disclosures apply**: financial
  institution (unlocks the Financed Emissions workspace, PCAF-style
  attribution + Scope 3 Category 15), listed entity (adds the ISSB-oriented
  disclosure pack) and export destinations (CBAM-relevant evidence trail).
  Countries: Zimbabwe, Kenya, Nigeria, South Africa, India, European Union —
  each with its own illustrative grid factor and currency mapping. Catalytic
  country changes can be made later in **Administration** (the inventory and
  the regulatory register re-derive; re-check tasks are raised automatically).

All processing happens **in your browser** — no server calls, no OCR, no data
leaves the machine. State persists in IndexedDB (Dexie) across reloads; the
danger zone in Administration is the only destructive action.

## The honesty contract

Every figure in the product follows these rules:

1. **Human approval.** Dashboards count only records you reviewed and
   approved. Extraction shows everything it found (or couldn't find) and you
   sign it off; corrections are logged.
2. **Document-driven.** Values come from uploaded documents — nothing is
   silently typed into dashboards. Images/scans request **manual keying**
   (this prototype deliberately has no OCR: a misread kWh is worse than a
   keyed one).
3. **Provenance.** Every record carries `measured / extracted / estimated`,
   its source document and evidence class. The **Data Passport** (.json
   export) is the machine-readable audit bundle.
4. **Flagged assumptions.** Emission/conversion factors labelled `illustrative`
   are placeholders pending market-verified values — flagged inline everywhere
   they're used and listed in Administration → factor table.
5. **No silent averaging.** When two independent documents disagree by more
   than 2% (critical at 15%), the pair is quarantined and you choose the
   defensible source. The losing records are moved to `superseded` (kept in
   the audit trail, never deleted) and dashboards deduplicate by
   document priority.
6. **Demo data is labelled.** The synthetic company, its documents and records
   are badged "Demo data — synthetic" on every surface and carry
   `isSynthetic: true` in the exported Passport.
7. **Illustrative grid factor.** The demo uses 0.45 kgCO₂e/kWh for Zimbabwe —
   visibly flagged as an illustrative placeholder (ZESA's hydro-dominated mix
   is typically far lower). Replace with measured data before real reporting.
   (Kenya-related starter samples use a 0.7 illustrative factor — same rule.)
8. **Regulatory text is orientation only.** The compliance register states
   which frameworks plausibly apply *derived from your profile attributes*
   with one-line public summaries — never legal advice. Deadlines require
   verification with the responsible authority.
9. **Conservative fallbacks are logged, not silent.** Where treatment data is
   unknown, waste is routed to the most conservative treatment (landfill with
   a correction note); unverified renewable instruments never lower a
   market-based Scope 2 claim — they raise a task instead. Every biogenic
   combustion number stays in a separate memo ledger, outside the fossil
   totals, by convention.

## The workflow (7 steps)

1. **Onboarding** — industry (molds the checklist), synthetic-or-own-company profile.
2. **Data & Evidence** — staged industry checklist (DocStage 1–9); upload
   real PDF/XLSX/CSV/DOCX files or route images to manual keying; general
   inbox for anything else.
3. **Real extraction** — in-browser parsing (`pdfjs`, `xlsx`, `papaparse`,
   `mammoth`) → fields, rows, confidence, duplicate detection, period checks.
4. **Human review** — edit anything before approving; approve → approved
   records; reject/flag with a reason (kept).
5. **Reconciliation** — bills-vs-register / invoice-vs-log pairing; ≤2% corroborates; >2% is your decision with a note; losing records superseded.
6. **Intelligence** — Overview · Environmental Performance (unit-split charts)
   · Financial Intelligence (tariffs, intensities, document ambiguity with a
   price tag) · Compliance & Readiness (score, licence countdowns) · Network
   (measured material flows + partner evidence).
7. **Decide & report** — Opportunities (solar PV / organics composting /
   effluent reuse / packaging swap, derived only from approved data, 3-scenario
   NPV/IRR/payback simulator) → Projects kanban; Reports print cleanly; CSV /
   XLSX / Data Passport exports.

## Screenshots

Real captures of the running app, seeded with the synthetic **Mavambo Foods** demo
(click any image to open the full-resolution PNG, 1600 px wide):

| | |
|---|---|
| [![Welcome — five-layer explainer, worked example, starter-sample loader](docs/screenshots/welcome.png)](docs/screenshots/welcome.png) | [![Overview — KPIs, scope donut, monthly trend, evidence-backed insights](docs/screenshots/overview.png)](docs/screenshots/overview.png) |
| **Welcome** — five-layer explainer, worked example, starter-sample loader | **Overview** — scope donut, monthly trend and the live decision layer |
| [![GHG Inventory — dual Scope 2, 15 Scope 3 categories, biogenic memo](docs/screenshots/ghg.png)](docs/screenshots/ghg.png) | [![Reconciliation — bill-vs-register conflicts side by side](docs/screenshots/reconciliation.png)](docs/screenshots/reconciliation.png) |
| **GHG Inventory** — dual Scope 2, 15 Scope 3 categories, biogenic memo, instrument verify | **Reconciliation** — conflicting documents side by side; never averaged or silently picked |
| [![Data & Evidence — staged checklist, uploads, review and approval](docs/screenshots/data-evidence.png)](docs/screenshots/data-evidence.png) | [![People & Accountability — roles, RACI matrix, live work queue](docs/screenshots/people.png)](docs/screenshots/people.png) |
| **Data & Evidence** — staged checklist, upload pipeline, human review and approval | **People & Accountability** — team roster, 9 role mandates, RACI matrix, work queue |
| [![Financed Emissions — PCAF-style attribution, Cat 15, DQ scoring](docs/screenshots/portfolio.png)](docs/screenshots/portfolio.png) | [![Compliance & Readiness — attribute-driven regulatory register](docs/screenshots/compliance.png)](docs/screenshots/compliance.png) |
| **Financed Emissions** — PCAF-style attribution (600 tCO₂e, 30.0% share, DQ 2), Cat 15 | **Compliance & Readiness** — attribute-driven regulatory register and evidence coverage |
| [![Reports & Passport — printable report, XLSX/CSV, Data Passport](docs/screenshots/reports.png)](docs/screenshots/reports.png) | |
| **Reports & Passport** — printable report, XLSX / CSV, machine-readable Data Passport (.json) | |

*All screenshots are synthetic demo data, badged "Demo data — synthetic" in the UI, and follow the
brand palette: deep teal `#064E50`, turquoise `#12C7C4`, lime `#A8E600`, coral `#F07867`.*

## The five connected layers

Every wider capability fits one chain — an insight exists only if evidence
produced it, and it finishes only when a person is answerable for it:

1. **Business Evidence** — documents → approved, reconciled records
   *(Data & Evidence · Reconciliation · Evidence & Audit Trail)*
2. **Validated Intelligence** — one GHG inventory (dual Scope 2, 15 Scope 3
   categories, biogenic memo), resource metrics, data-quality scores, the
   transparent factor library with company-confirmed overrides
   *(GHG Inventory · Emission Factors · Performance · Financed Emissions)*
3. **Decision Intelligence** — insights with the computation chain, financial
   & carbon stake shown, opportunities and the attribute-driven compliance
   register *(Overview · Opportunities · Compliance & Readiness)*
4. **People & Responsibility** — professional roles (9), RACI matrix, live
   work queue fed by insights; every assignment and completion audited
   *(People & Accountability)*
5. **Action & Outcomes** — completed tasks, funded projects, preserved
   calculation runs, the report pack and the Data Passport
   *(Projects · Reports & Passport)*

Worked example, as shipped: approve October's 26,900 kWh → the ELEC-SPIKE
insight fires (+63% vs median, US$1,761/month stake, 4.7 tCO₂e) → a task is
raised for the Facility / Energy Manager → assign & complete (cause logged)
→ the solar opportunity reflects the real consumption → the outcome lands in
the audit trail and reports.

## Architecture

```
app/
  page.tsx                 landing: five-layer explainer, worked example,
                           full demo + starter-sample loader + guided path
  onboarding/              guided setup (industry → mode → profile with
                           institutional toggles → pack → ready)
  app/                     workspace shell (AppShell, persona picker, role-
                           scoped nav by accessNav) + routes:
    page.tsx               Overview (stats, insight cards with chain & stake,
                           assign/track, scope donuts, trends)
    data/                  Data & Evidence (checklist, upload, pipeline, review/approve)
    reconciliation/        side-by-side conflicts, keep left/right + notes
    ghg/                   GHG Inventory: 25-category workspace, dual Scope 2
                           (+ instrument verify/withdraw), screening editors,
                           engine notes, preserved calculation runs
    factors/               factor library + company-confirmed overrides
    audit/                 evidence index, per-record trace, audit feed,
                           screening completeness
    performance/           energy / water balance / waste / GHG deep dive
    financial/             spend, tariffs, unit economics, ambiguity cost
    compliance/            readiness score, licence countdowns, regulatory
                           intelligence register (attribute-driven)
    people/                roster & workload, role reference, RACI editor,
                           work queue (assign/complete), completed outcomes
    portfolio/             Financed Emissions (PCAF-style attribution, DQ
                           scoring) — requires financial-institution profile
    opportunities/         derived cases + drawer simulator + convert
    projects/              5-column kanban, status audit
    network/               measured material flows, partner evidence
    reports/               printable report + CSV/XLSX + Data Passport
    officer/               deterministic Q&A Sustainability Officer
    admin/                 settings, market change flow, profile toggles,
                           factor table, danger zone
    business/              profile, facilities, products, workflow card
    help/                  guide + honesty contract + FAQ
components/ui/             glass primitives, charts kit, forms, overlays
lib/
  domain.ts                typed model (Company, CompanyDoc, records, checks,
                           tasks, team, portfolios, instruments, calc runs…)
  industries.ts            7 industry configs, DocStage 1..9 + per-industry
                           Scope 3 document specs (supplier declarations,
                           renewable contracts, biomass ledgers…)
  metrics.ts               metric registry (units, modules, labels)
  ghg.ts                   GHG catalog: 25 categories (groups, DQ, SC3 rows)
  roles.ts                 9 role mandates, accessNav, RACI template
  regulatory.ts            framework registry + onCountryChange re-checks
  portfolio.ts             PCAF attribution + data-quality scoring
  store.ts                 zustand store + Dexie persistence (+safe selectors)
  db.ts                    Dexie schema (files/state/meta) — one DB, blobs saved
  reconciliation.ts        pure pairwise-check engine (+ duplicate detection)
  extraction/              parse.ts (pdf/xlsx/csv/docx router), fieldmaps,
                           sheetmaps, toRecords (25+ routing cases), pipeline
  calc/                    ghg.ts (single inventory engine computeInventory),
                           intel.ts (totals/coverage + delegates to engine),
                           insights.ts (8 evidence-backed derivers),
                           queue.ts (insight→task & regulatory task queues),
                           evidence.ts (evidence index, traces, audit feed),
                           factors.ts (factor registry + grid by market),
                           opportunities.ts (derive + NPV/IRR/payback),
                           officer.ts (deterministic Q&A with sources)
  demo.ts                  full demo seed + sampleDemo(industry) seeds
  synthetic/packgen.ts     downloadable synthetic document pack (PDF/XLSX/…)
```

Key engineering notes:

- **Snapshot-safe selectors.** Zustand selectors must return *stable* values.
  Derived arrays (e.g. company-filtered docs) are computed in `useMemo` helpers
  (`useCompanyDocs`, `useCompanyRecords`) — never as fresh arrays inside a
  selector (a fresh array in a selector loops `useSyncExternalStore` forever;
  this bit once and the fix pattern is used everywhere, including the
  portfolio page).
- **Idempotency.** Calculation runs digest their inputs (`inputDigest`) so
  re-running the same evidence doesn't fork result sets (slot cap 60). Tasks
  materialised from insights/regulatory events key on `sourceRef`
  (`insight:<ID>`, `reg:<title>:<i>`) so effects may re-run safely.
- **One inventory engine.** `lib/calc/ghg.ts → computeInventory` is the single
  source of truth for Scope 1/2/3, biogenic memo and DQ; `intel.ts` delegates
  to it, and insight derivers consume its output — the GHG workspace, reports
  and passport can never disagree.
- **Dual Scope 2 rule.** Only energy instruments with *checked* retirement
  evidence reduce market-based Scope 2; unverified instruments trigger notes
  and tasks, never claims.
- **Preserved runs.** Every calculated run can be snapshotted (factor keys,
  record count, notes) and replayed from the GHG workspace and Reports.

**Demo baseline restatement.** The expanded engine *recalculated* the
synthetic demo's headline figures relative to the v1 README era:

- **October electricity is now 26,900 kWh** (a 63% spike over the median) —
  deliberate story: a compressor fault drives the ELEC-SPIKE chain.
- **Sludge is no longer scope-neutral**: the waste-treatment case now lands
  in Category 5 with a `treated_landfill` fallback where evidence is missing
  (flagged, never assumed zero).
- Category 5 totals include that fallback; totals shift accordingly and the
  Food starter samples use screening-level Scope 3 defaults (labelled).
- **Persistence.** Only data fields are serialised (not actions) into the
  Dexie `state` table; file blobs go to the `files` table keyed by doc id.
- **Reconciliation is record-based.** A resolution supersedes the losing
  side's records with `supersededByCheckId`; the resolved check stays visible
  with both sides in the ledger; intel excludes superseded records.
- **Charts.** One chart kit (`components/ui/charts.tsx`) — shared tooltip,
  short month labels, no unit mixing on a single axis (unit carrier chips).
- **Print.** `@media print` styles remove chrome and inline glass for a clean
  A4 report (`#print-area`, `.no-print`, `.print-bare`, `.print-no-break`).

## Manual-entry (no OCR) path

Upload a photo/scan → the document enters `manual-entry-required` state →
the review drawer asks for the key figures with labelled fields (kWh, m³, L…)
→ your entries become records with `measured` evidence and full approval
trail. Honest and auditable.

## Testing notes

- Type-clean: `.\node_modules\.bin\tsc.cmd --noEmit`.
- Acceptance-run (Mavambo Foods): onboarding → approve-real-upload (CSV
  register row: kWh 18,450, spend, gen-hours, LPG become 4 new records;
  overview total moved 170,650 → 189,100 exactly) → resolve both seeded
  conflicts → footprint/category cross-check (1,247.2 tCO₂e total =
  1,083.7 + 76.8 + 63.5 + 7.2 + 16.0) → opportunities (4 derived, simulator
  NPV/IRR checks out) → convert → Reports + Passport/CSV/XLSX exports.
- Persistence verified across hard reloads (Dexie `state` row).
- Browser QA (expansion-era, all pages console-error-free):
  - **A — full demo chain**: ELEC-SPIKE insight (chain + US$/tCO₂e stakes)
    → auto-raised task → assigned to the Facility / Energy Manager →
    completed (open tasks 6→5, completed-outcomes audited 1) → verify the
    35,000 kWh PPA instrument → market-based Scope 2 moves 80.6 → 65.7 tCO₂e
    while location-based stays 80.6.
  - **B — starter samples**: Mining (Selous Aggregates, 561 MWh, 7 awaiting
    Scope 3 cats) and Manufacturing (Athi Metalworks, Kenya factor 0.7/KSh)
    load with per-industry insights.
  - **C — financial profile**: isFinancial ticked in Administration →
    Financed Emissions unlocks → portfolio created ("Clean Africa Facility")
    → investee Masuwo Aggregates: 450,000 outstanding ÷ 1,500,000 base =
    30.0% attribution × 2,000 t investee S1+S2 = **600 tCO₂e**, scored
    *DQ 2 — reported, unaudited* → GHG inventory shows Cat 15 *Investments ·
    Relevant & quantified · 600 t* with the portfolio cross-link.
  - **D — people**: work queue assign + complete audited; persona picker
    scopes navigation (Facility / Energy Manager → Overview, My Business,
    GHG Inventory only); full access restores all 19 items.
  - **E — country change**: market → Nigeria re-derives the regulatory
    register (Nigeria climate-act orientation appears, attribute-driven
    PCAF retained) and queues the re-check task
    (`reg:Regulatory register re-check after country change:0`).
  - **F — landing**: five-layer explainer, worked-example chain and the
    starter-sample control verified present and readable.
- **Screenshots** (`docs/screenshots/`) are real 1600 px captures of the running
  app seeded with the Mavambo Foods demo, taken with headless Chrome over the
  DevTools Protocol; the portfolio capture follows acceptance test **C**
  (financial profile enabled → Clean Africa Facility → 600 tCO₂e, 30.0%, DQ 2).
- CI (`.github/workflows/ci.yml`) runs `npm run typecheck` and `npm run build`
  on every push and pull request.
