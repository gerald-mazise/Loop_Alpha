# Architecture Decision Records

## 1. Five connected layers

Every workspace belongs to exactly one layer, and every layer feeds the next:

| Layer | What it does | Surfaces |
|-------|--------------|----------|
| 1 · Business Evidence | Documents → approved, reconciled records | Data & Evidence · Reconciliation · Evidence & Audit Trail |
| 2 · Validated Intelligence | One GHG inventory (dual Scope 2, 15 Scope 3 categories, biogenic memo), factor library, company-confirmed overrides | GHG Inventory · Emission Factors · Performance · Financed Emissions |
| 3 · Decision Intelligence | Insights with computation chain + financial/carbon stake; attribute-driven compliance register | Overview · Opportunities · Compliance & Readiness |
| 4 · People & Responsibility | 9 professional roles, RACI matrix, live work queue; every assignment/completion audited | People & Accountability |
| 5 · Action & Outcomes | Completed tasks, funded projects, preserved calculation runs, report pack + Data Passport | Projects · Reports & Passport |

An insight can only appear if evidence produced it, and it can only finish once a person has been answerable for it.

## 2. Single source of truth for GHG

`lib/calc/ghg.ts → computeInventory` is the single source of truth for Scope 1/2/3, biogenic memo, and data quality.
- `lib/calc/intel.ts` delegates to the engine — the GHG workspace, reports, and Data Passport can never disagree.
- `lib/calc/insights.ts` exposes eight evidence-backed insight derivers.
- `lib/calc/queue.ts` materialises insight → task and regulatory → task links idempotently.

## 3. Dual Scope 2 rule

Only energy instruments with **checked** retirement/ownership evidence lower market-based Scope 2. Unverified instruments trigger notes and tasks only — never claims.

## 4. Idempotency

- Calculation runs keyed by `inputDigest` (slot cap 60) — re-running the same evidence never forks results.
- Tasks keyed by `sourceRef` (`insight:<ID>` / `reg:<title>:<i>`) — effects may re-run safely.

## 5. Snapshot-safe selectors

Zustand selectors return stable primitives. Derived arrays (company-filtered docs/records) are computed in `useMemo` helpers (`useCompanyDocs`, `useCompanyRecords`) — never as fresh arrays inside a selector, which would loop `useSyncExternalStore` forever. This bug was found and fixed during QA in `app/app/portfolio/page.tsx`.

## 6. Honesty contract

- Illustrative factors flagged inline everywhere; listed in Administration → factor table.
- Synthetic/demo data badged "Demo data — synthetic" on every surface; `isSynthetic: true` in the Data Passport.
- No OCR — images/scans request manual keying.
- Regulatory text is orientation only, never legal advice.
- Conservative fallbacks (e.g., untreated waste → landfill with correction note) logged, never silent.
