# Changelog

All notable changes to Loop Alpha are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project adheres to [Semantic Versioning](https://semver.org/).

## [2.0.0] — 2027-01-01

The **Intelligence Architecture Expansion**: Loop Alpha grows from a document
intake tool into five connected layers — Business Evidence → Validated
Intelligence → Decision Intelligence → People & Responsibility → Action &
Outcomes — while keeping the honesty contract at the centre.

### Added

- **Onboarding** — guided setup for 7 industries (Food Processing, General
  Manufacturing, Agriculture, Mining, Logistics, Hospitality, Retail) with
  industry-specific document checklists; profile toggles for financial
  institution (unlocks Financed Emissions / PCAF + Scope 3 Cat 15), listed
  entity (ISSB-oriented disclosure pack) and export destinations (CBAM evidence
  trail); Nigeria + NGN added to countries/currencies; selected-card styling and
  industry-specific synthetic defaults.
- **GHG Inventory workspace** — one engine (`lib/calc/ghg.ts → computeInventory`)
  covering Scope 1, dual Scope 2 (location-based and market-based), all 15
  Scope 3 categories, a separate biogenic CO₂ memo ledger, screening editors,
  data-quality notes, energy instruments with verify/withdraw (unverified
  instruments never reduce market-based Scope 2) and preserved calculation runs
  keyed by `inputDigest`.
- **Emission Factors** — transparent factor library with company-confirmed
  overrides; illustrative factors flagged inline everywhere they are used.
- **Compliance & Readiness** — attribute-driven regulatory intelligence
  register (e.g. GHG Protocol, Zimbabwe, Nigeria, Kenya, PCAF — orientation
  only, never legal advice), evidence coverage by production stage, licence
  countdowns, and automatic re-check tasks when the market/country changes.
- **People & Accountability** — 9 professional role mandates, team roster and
  workload, editable RACI matrix, live work queue fed by insights and
  regulatory re-checks, audited completions, persona-scoped navigation.
- **Financed Emissions (Portfolio)** — PCAF-style attribution
  (`outstanding ÷ (equity + debt)`), Scope 3 Category 15 cross-link, per-exposure
  data-quality scoring (DQ 1–5) and labelled estimation path when investee data
  is not yet reported.
- **Reconciliation** — inline duplicate-document manager on the duplicate check
  card: earliest upload is kept, each other copy can be deleted individually or
  swept in one click; check clears automatically when one copy remains;
  superseded figures stay in the audit trail.
- **Overview decision layer** — evidence-backed insights with computation
  chain, financial and carbon stakes, one-click assignment and outcome
  tracking (e.g. the ELEC-SPIKE story: 26,900 kWh October anomaly → task →
  owner → completed → verified PPA instrument moves market-based Scope 2 from
  80.6 to 65.7 tCO₂e).
- **Docs & repo** — `README.md` rewritten with the honesty contract, five-layer
  architecture, route/lib map, QA record and real screenshots; `LICENSE` (MIT),
  `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `CHANGELOG.md`,
  `docs/ARCHITECTURE.md`, `docs/banner.png`, `docs/screenshots/` (9 real
  captures of the running app), `.github/` CI workflow, issue templates, PR
  template and `.editorconfig`.

### Changed

- Reconciliation duplicate check text now describes the inline keep-first /
  delete-copy workflow.
- `README.md` documents the restated demo baseline: October electricity is
  26,900 kWh (+63% vs median), sludge routes to Category 5 via a logged
  `treated_landfill` fallback, and the Food starter samples use labelled
  screening-level Scope 3 defaults.
- Package metadata completed (`repository`, `homepage`, `bugs`, `keywords`,
  `license`, `engines`).

### Fixed

- `/app/portfolio` no longer crashes with "Maximum update depth exceeded" —
  derived arrays are computed in `useMemo` from raw store slices instead of
  fresh `.filter()` arrays inside Zustand selectors.
- Duplicate documents no longer inflate the evidence base — first copy is kept
  and extra copies can be removed without losing the audit trail.
- Onboarding "Enter my own company" now resets the form to the **selected**
  industry's synthetic defaults (previously always the food defaults).
- `/onboarding` production build no longer fails: `useSearchParams()` is
  wrapped in a `<Suspense>` boundary.
- Mojibake in Compliance & Readiness UI strings (em dashes and middle dots
  rendered as `â€”` / `Â·`) corrected.

### Security

- Local-first by design: all parsing, calculations and persistence happen in
  the browser (IndexedDB via Dexie); no server calls for calculations, no OCR,
  no secrets in the repository. See `SECURITY.md`.
