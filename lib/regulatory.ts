/* ============================================================================
 * Loop Alpha — Regulatory intelligence (orientation layer)
 *
 * INTEGRITY RULES:
 *  1. Every framework entry carries `basis` naming where the orientation comes
 *     from. Summaries are orientation ONLY — the platform never presents them
 *     as legal advice, and deadlines are carried as "verify" notes.
 *  2. Suitability is driven by company attributes (market, exporter, listed,
 *     financial institution) — never invented.
 *  3. Changing a country re-derives the grid factor and re-flags factors, so
 *     the inventory is recalculated and the change is audited + tasked.
 * ========================================================================== */
import type { Company, DocType } from "./domain";

export interface RegFramework {
  id: string;
  title: string;
  region: string;
  audience: "all" | "financial" | "exporter" | "listed" | "large-emitter";
  /** Orientation summary — NOT a legal interpretation. */
  orientation: string;
  /** What the platform can actually evidence for this framework. */
  platformSupport: string[];
  /** Document types Loop Alpha asks for to evidence this framework. */
  evidenceDocTypes: DocType[];
  deadlineNote: string;
  /** Where this orientation text comes from — shown in UI. */
  basis: string;
}

export const REG_FRAMEWORKS: RegFramework[] = [
  {
    id: "ghg-protocol",
    title: "GHG Protocol Corporate + Scope 3 Standard",
    region: "Global",
    audience: "all",
    orientation:
      "The accounting backbone: scopes 1/2/3, the 15 Scope 3 categories, dual Scope 2 (location & market) and the treatment of biogenic carbon.",
    platformSupport: [
      "Screening per category with justification log",
      "Activity data → factor → result traceability",
      "Dual Scope 2 with instrument-coverage evidence",
      "Calculation runs preserved with factor versions",
    ],
    evidenceDocTypes: ["utility.electricity", "fuel.invoice", "materials.purchase", "waste.invoice"],
    deadlineNote: "No deadline — accounting standard; follow for every period.",
    basis: "Public standards (GHG Protocol). Summaries are orientation only.",
  },
  {
    id: "zw-carbon",
    title: "Zimbabwe — carbon projects & credit registry (orientation)",
    region: "Zimbabwe",
    audience: "all",
    orientation:
      "Zimbabwe operates a national framework for authorising and recording carbon projects/credits. An audited inventory is the starting position for any participation discussion.",
    platformSupport: [
      "Activity-data inventory with evidence trail",
      "Illustrative-factor flags that must be cleared before any claim",
      "Exportable report pack for advisors/verifiers",
    ],
    evidenceDocTypes: ["utility.electricity", "fuel.invoice", "waste.invoice"],
    deadlineNote: "Project-specific — verify current authorisation requirements with the relevant authority.",
    basis: "Public framework summaries (orientation). Prototype demo — confirm with counsel before acting.",
  },
  {
    id: "kenya-climate",
    title: "Kenya — Climate Change framework (orientation)",
    region: "Kenya",
    audience: "all",
    orientation:
      "Kenya's climate framework assigns mitigation obligations and reporting expectations to regulated sectors, including annual reporting paths and carbon-market participation rules.",
    platformSupport: [
      "Annual inventory with screend Scope 3",
      "Data-quality labelling per record",
      "Evidence workspace for regulator requests",
    ],
    evidenceDocTypes: ["utility.electricity", "fuel.invoice", "evidence.supplier-declaration"],
    deadlineNote: "Verify current reporting calendar — carried here as orientation only.",
    basis: "Public framework summaries (orientation). Prototype demo — confirm with counsel before acting.",
  },
  {
    id: "nigeria-climate",
    title: "Nigeria — climate act orientation",
    region: "Nigeria",
    audience: "all",
    orientation:
      "Nigeria's climate framework includes carbon budgeting and compliance paths for entities in scope, plus carbon trading regulations.",
    platformSupport: [
      "Inventory evidence pack",
      "Factor transparency & versioning",
      "Assigned follow-up tasks per gap",
    ],
    evidenceDocTypes: ["utility.electricity", "fuel.invoice"],
    deadlineNote: "Verify with responsible authorities — orientation only.",
    basis: "Public framework summaries (orientation). Prototype demo — confirm with counsel before acting.",
  },
  {
    id: "eu-cbam",
    title: "EU CBAM (export-facing) — embedded emissions",
    region: "European Union",
    audience: "exporter",
    orientation:
      "EU importers of covered goods (iron/steel, cement, fertilisers, aluminium, electricity, hydrogen) must report embedded emissions of what they import. Producers exporting into that supply chain get asked for production-based product emissions — from a defensible method.",
    platformSupport: [
      "Export flag → product-level data requirements surfaced",
      "Supplier/fuel evidence for embedded-emission inputs",
      "Illustrative factor flags so product claims stay honest",
    ],
    evidenceDocTypes: ["production.report", "materials.purchase", "fuel.invoice", "evidence.energy-certificate"],
    deadlineNote: "Phased EU schedule — verify dates for the relevant import window.",
    basis: "Public EU regulation summaries (orientation). Prototype demo—not compliance software.",
  },
  {
    id: "issb-s2",
    title: "ISSB IFRS S2 — climate disclosure",
    region: "Capital markets",
    audience: "listed",
    orientation:
      "Listed companies face investor-grade disclosure expectations covering governance, strategy and Scope 1/2/3 emissions, including industry metrics.",
    platformSupport: [
      "Inventory + intensity metrics with decade trace",
      "Screening rationale for excluded categories",
      "Report pack export",
    ],
    evidenceDocTypes: ["utility.electricity", "production.report"],
    deadlineNote: " jurisdiction-dependent adoption — verify with the exchange/listing rules.",
    basis: "Public IFRS S2 summaries (orientation). Prototype demo — confirm with counsel before acting.",
  },
  {
    id: "pcaf",
    title: "PCAF — financed emissions standard",
    region: "Financial institutions",
    audience: "financial",
    orientation:
      "Attribution of emissions of borrowers/investees to the financer, with a documented data-quality score per exposure and disclosure-comparable outputs.",
    platformSupport: [
      "Portfolio & investee workspace with attribution formulas",
      "PCAF-style data-quality scoring (reported vs estimated)",
      "Category 15 integration into the inventory",
    ],
    evidenceDocTypes: ["register.investments"],
    deadlineNote: "Voluntary standard; disclosure timing set by the institution.",
    basis: "Public PCAF standard summaries (orientation). Formulas shown in-form are the canonical simplified PCAF shapes.",
  },
];

export function applicableFrameworks(company: Company): RegFramework[] {
  const out: RegFramework[] = [REG_FRAMEWORKS[0]]; // the accounting backbone applies to everyone
  const market = company.market;
  if (market) {
    out.push(...REG_FRAMEWORKS.filter((f) => f.region === market && f.audience === "all"));
  }
  if (company.isFinancial) out.push(...REG_FRAMEWORKS.filter((f) => f.audience === "financial"));
  if (company.isListed) out.push(...REG_FRAMEWORKS.filter((f) => f.audience === "listed"));
  if (company.exportsTo) out.push(...REG_FRAMEWORKS.filter((f) => f.audience === "exporter"));
  /* de-duplicate, keep first occurrence order (backbone first) */
  const seen = new Set<string>();
  return out.filter((f) => (seen.has(f.id) ? false : (seen.add(f.id), true)));
}

/** Doc requirements the platform asks for when a framework applies. */
export function frameworkDocRequirements(company: Company): { framework: RegFramework; docTypes: DocType[] }[] {
  return applicableFrameworks(company).map((f) => ({
    framework: f,
    docTypes: f.evidenceDocTypes,
  }));
}

/* ---------------------------------------------------------------------------
 * Country change consequences — the honest recalc story.
 * ------------------------------------------------------------------------- */
export interface CountryChangeResult {
  notes: string[];
  taskSpecs: Array<{
    kind: "regulatory";
    title: string;
    detail: string;
    severity: 1 | 2 | 3;
    suggestedRole?: "compliance-officer" | "carbon-accountant";
  }>;
}

export function onCountryChange(oldMarket: string | null | undefined, nextCompany: Company): CountryChangeResult {
  const notes: string[] = [];
  const taskSpecs: CountryChangeResult["taskSpecs"] = [];
  const gridFor = (m?: string | null) => (m === "Zimbabwe" ? 0.45 : 0.7); // demo factors — mirrors lib/calc/factors
  if (oldMarket !== nextCompany.market) {
    notes.push(
      `Scope 2 grid factor re-derived for ${nextCompany.market} — the whole inventory recalculates under the new geography.`
    );
    taskSpecs.push({
      kind: "regulatory",
      title: "Regulatory register re-check after country change",
      detail: `Market changed${oldMarket ? ` from ${oldMarket} ` : " "}to ${nextCompany.market}. Re-review applicable frameworks, deadlines and filing evidence.`,
      severity: 1,
      suggestedRole: "compliance-officer",
    });
    if (gridFor(oldMarket) !== gridFor(nextCompany.market)) {
      taskSpecs.push({
        kind: "regulatory",
        title: "Verify the national grid factor for the new market",
        detail: `The platform ships an ILLUSTRATIVE grid factor (${gridFor(nextCompany.market)} kgCO2e/kWh). Obtain the official national factor and log it as a company-confirmed override before any external claim.`,
        severity: 1,
        suggestedRole: "carbon-accountant",
      });
    }
  }
  return { notes, taskSpecs };
}
