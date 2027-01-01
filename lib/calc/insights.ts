/* ============================================================================
 * Loop Alpha — Decision intelligence: insights derived from the evidence base
 *
 * Every insight is: evidence-backed (numbers + factor provenance), explainable
 * (the chain is listed), financially/environmentally quantified, and carries
 * an owner role + a task spec so it can be assigned and tracked to an outcome.
 * Pure function — pages derive them, the queue materialises tasks from them.
 * ========================================================================== */
import type { Company, EnergyInstrument, RoleId, Scope3Screening, TaskItem } from "@/lib/domain";
import type { Intel } from "./intel";

export type InsightModule = "energy" | "water" | "waste" | "materials" | "carbon" | "finance" | "regulatory";

export interface Insight {
  id: string; // stable catalogue id: "ELEC-SPIKE" etc.
  title: string;
  module: InsightModule;
  layerLabel: string; // which chain layer this drives (for the UI)
  severity: 1 | 2 | 3; // 1 = act now
  evidence: string; // the measured delta with numbers
  explain: string[]; // the computation chain, step by step
  costNote?: string; // financial stake
  co2eNote?: string; // carbon stake
  opportunityKey?: string; // conversion path in the opportunity catalogue
  task: {
    kind: TaskItem["kind"];
    title: string;
    detail: string;
    href: string;
    suggestedRole: RoleId;
    severity: 1 | 2 | 3;
  };
}

export interface InsightExtras {
  instruments: EnergyInstrument[];
  screening: Scope3Screening[];
  financedT?: number;
}

const energyTariff = (company: Company): number => (company.currency === "KES" ? 15.4 : 0.17);
const currencyFmt = (company: Company, v: number): string =>
  `${company.currencySymbol}${Math.round(v).toLocaleString()}`;

function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/* Generic month-over-history spike finder for a metric with monthly activity.
 * Returns the delta details or null when there is no spike worth acting on. */
function spikeOf(
  byMonth: Record<string, number>,
  opts: { minRel?: number; minAbs?: number; minMonths?: number }
): { month: string; value: number; base: number; relPct: number; abs: number } | null {
  const entries = Object.entries(byMonth).filter(([, v]) => v > 0).sort((a, b) => a[0].localeCompare(b[0]));
  if (entries.length < (opts.minMonths ?? 3)) return null;
  const [lastMonth, lastVal] = entries[entries.length - 1];
  const history = entries.slice(0, -1).map(([, v]) => v);
  const base = median(history);
  if (base <= 0) return null;
  const abs = lastVal - base;
  const relPct = (abs / base) * 100;
  if (relPct < (opts.minRel ?? 35) || Math.abs(abs) < (opts.minAbs ?? 250)) return null;
  return { month: lastMonth, value: lastVal, base, relPct, abs };
}

export function deriveInsights(company: Company, intel: Intel, extras: InsightExtras): Insight[] {
  const out: Insight[] = [];
  const tariff = energyTariff(company);
  const gFactor = intel.ghg.gridFactorUsed;

  /* ---------------- 1. Electricity spike → bills → carbon → cost story ---------------- */
  {
    const byMonth: Record<string, number> = {};
    for (const mv of intel.energy.gridByMonth) byMonth[mv.month] = mv.value;
    const sp = spikeOf(byMonth, { minAbs: 500 });
    if (sp && gFactor) {
      const tCO2e = (sp.abs * gFactor.kgCO2ePerUnit) / 1000;
      const cost = sp.abs * tariff;
      out.push({
        id: "ELEC-SPIKE",
        title: `Electricity consumption spiked in ${sp.month}`,
        module: "energy",
        layerLabel: "Business evidence → Decision intelligence",
        severity: sp.relPct >= 60 ? 1 : 2,
        evidence: `${sp.month}: ${Math.round(sp.value).toLocaleString()} kWh vs median ${Math.round(sp.base).toLocaleString()} kWh across prior months (+${sp.relPct.toFixed(0)}%).`,
        explain: [
          "Approved electricity records (bills/registers) were reconciled and summed per month.",
          `The ${sp.month} total sits ${sp.relPct.toFixed(0)}% above the median of the rest of the period.`,
        ],
        costNote: `${currencyFmt(company, cost)} extra spend that month at the applied tariff (${currencyFmt(company, sp.abs * 12 * tariff)}/year if sustained).`,
        co2eNote: `${tCO2e.toFixed(1)} tCO2e that month on the grid factor (${gFactor.kgCO2ePerUnit} kg/kWh, ${gFactor.factorClass}).`,
        opportunityKey: "solar-pv",
        task: {
          kind: "review",
          title: "Investigate the electricity spike — check the bills behind it",
          detail: `${sp.month} consumption is ${sp.relPct.toFixed(0)}% above the monthly median (${Math.round(sp.base).toLocaleString()} kWh). Verify the invoice(s), check for breakdown/leak idling, and log the cause; if it is real demand growth, feed it into the solar case.`,
          href: "/app/business",
          suggestedRole: "facility-owner",
          severity: sp.relPct >= 60 ? 1 : 2,
        },
      });
    }
  }

  /* ---------------- 2. Fuel spike ---------------- */
  {
    const byMonth: Record<string, number> = {};
    for (const m of intel.months) {
      byMonth[m] =
        (intel.totals["fuel.diesel_l"]?.byMonth[m] ?? 0) +
        (intel.totals["fuel.petrol_l"]?.byMonth[m] ?? 0) +
        (intel.totals["fuel.lpg_kg"]?.byMonth[m] ?? 0);
    }
    const sp = spikeOf(byMonth, { minAbs: 300, minRel: 40 });
    if (sp) {
      const tCO2eApprox = (sp.abs * (2.68 * 0.7 + 2.31 * 0.2 + 1.55 * 0.1)) / 1000; // blended assuming fuel mix
      const cost = sp.abs * (company.currency === "KES" ? 232 : 1.94);
      out.push({
        id: "FUEL-SPIKE",
        title: `Fuel use spiked in ${sp.month}`,
        module: "energy",
        layerLabel: "Business evidence → Decision intelligence",
        severity: 2,
        evidence: `${sp.month} liquid-fuel (diesel+petrol+LPG): ${Math.round(sp.value).toLocaleString()} L/kg vs median ${Math.round(sp.base).toLocaleString()} (+${sp.relPct.toFixed(0)}%).`,
        explain: [
          "Approved fuel records summed per month.",
          "Compared against the median of the other months of the period.",
        ],
        costNote: `${currencyFmt(company, cost)} extra that month (at applied unit prices).`,
        co2eNote: `≈ ${tCO2eApprox.toFixed(1)} tCO2e (Scope 1, combustion factors).`,
        task: {
          kind: "review",
          title: "Investigate the fuel spike — reconcile against fuel invoices",
          detail: `${sp.month} fuel volumes run ${sp.relPct.toFixed(0)}% above the monthly median. Re-check the fuel delivery invoices vs the log, and describe the operational cause.`,
          href: "/app/business",
          suggestedRole: "facility-owner",
          severity: 2,
        },
      });
    }
  }

  /* ---------------- 3. Grid factor is still an illustrative placeholder ---------------- */
  if (gFactor?.factorClass === "illustrative") {
    out.push({
      id: "FACTOR-GRID-PLACEHOLDER",
      title: "The national grid factor is an unverified placeholder",
      module: "carbon",
      layerLabel: "Validated intelligence → Decision intelligence",
      severity: 2,
      evidence: `Scope 2 currently uses ${gFactor.kgCO2ePerUnit} kgCO2e/kWh (${gFactor.basis.slice(0, 120)}…).`,
      explain: [
        "The library ships an illustrative grid factor to make the demo run.",
        "Every electricity row in the inventory inherits this flag until a verified national factor is logged.",
      ],
      co2eNote: `Scope 2 (${intel.ghg.scope2.toFixed(1)} tCO2e) changes proportionally with this factor.`,
      task: {
        kind: "factor-gap",
        title: "Obtain & log the official national grid factor",
        detail: `Download the current national grid emission factor for ${company.market}, record its source and vintage, then save it as a company-confirmed override (the library file itself stays immutable).`,
        href: "/app/factors",
        suggestedRole: "carbon-accountant",
        severity: 2,
      },
    });
  }

  /* ---------------- 4. Unverified renewable instruments block market-based claims ---------------- */
  const openInstruments = extras.instruments.filter((i) => !i.verified);
  if (openInstruments.length > 0) {
    const kwh = openInstruments.reduce((s, i) => s + i.kWhCovered, 0);
    out.push({
      id: "INSTRUMENT-UNVERIFIED",
      title: `${openInstruments.length} energy instrument(s) cannot support a market-based claim yet`,
      module: "carbon",
      layerLabel: "Business evidence → Validated intelligence",
      severity: 2,
      evidence: `${kwh.toLocaleString()} kWh claimed coverage across ${openInstruments.map((i) => i.kind).join(", ")} — retirement/ownership evidence not checked.`,
      explain: [
        "Dual Scope 2 keeps the market figure honest: only instruments with checked retirement evidence lower the market-based result.",
        "These instruments are recorded but currently excluded from the calculation.",
      ],
      task: {
        kind: "review",
        title: "Check retirement/ownership evidence for the claimed instruments",
        detail: `Open the GHG workspace and verify the ${openInstruments.length} outstanding instrument(s) (${kwh.toLocaleString()} kWh). Until verified they do not lower the market-based figure.`,
        href: "/app/ghg",
        suggestedRole: "carbon-accountant",
        severity: 2,
      },
    });
  }

  /* ---------------- 5. Scope 3 material categories still awaiting data ---------------- */
  {
    const materialAwaiting = intel.ghg.byCatRows.filter((row) => {
      if (row.status !== "awaiting-data") return false;
      const scr = extras.screening.find((s) => s.cat === row.cat);
      return scr ? scr.applicable && scr.relevance !== "low" : true; // engine already screened relevant
    });
    if (materialAwaiting.length > 0) {
      const cats = materialAwaiting.map((r) => `Cat ${r.cat} · ${r.short}`).join(", ");
      out.push({
        id: "SCOPE3-AWAITING",
        title: `${materialAwaiting.length} material Scope 3 categor${materialAwaiting.length === 1 ? "y is" : "ies are"} still awaiting data`,
        module: "carbon",
        layerLabel: "Validated intelligence → Decision intelligence",
        severity: 2,
        evidence: cats,
        explain: [
          "Screening flagged these categories as relevant for your industry.",
          "No activity data has been collected yet — the categories are honestly labelled awaiting-data rather than assumed zero.",
        ],
        task: {
          kind: "scope3-gap",
          title: "Start data collection for the outstanding Scope 3 categories",
          detail: `Collect the activity data listed per category: ${cats}. Spend-based estimation is available as a labelled fallback.`,
          href: "/app/ghg",
          suggestedRole: "procurement",
          severity: 2,
        },
      });
    }
  }

  /* ---------------- 6. Spend-based categories can be upgraded with supplier data ---------------- */
  {
    const spendRows = intel.ghg.byCatRows.filter(
      (r) => r.status === "estimated" && r.methodology.startsWith("Spend-based")
    );
    if (spendRows.length > 0) {
      const cats = spendRows.map((r) => `Cat ${r.cat} · ${r.short}`).join(", ");
      out.push({
        id: "SCOPE3-SPEND-ONLY",
        title: "Some Scope 3 categories run on spend-based estimation",
        module: "carbon",
        layerLabel: "Validated intelligence → Decision intelligence",
        severity: 3,
        evidence: cats,
        explain: [
          "No physical activity data exists for these categories, so spend × economy-average factors were used.",
          "Every resulting number is labelled estimated and carries a high uncertainty rating.",
        ],
        task: {
          kind: "supplier-request",
          title: "Request supplier-specific emissions data to replace spend-based estimates",
          detail: `Send supplier declarations covering: ${cats}. Replacing spend-based factors with supplier data is the single biggest data-quality upgrade available here.`,
          href: "/app/business",
          suggestedRole: "procurement",
          severity: 3,
        },
      });
    }
  }

  /* ---------------- 7. Waste recovery rate low → circular opportunity ---------------- */
  if (intel.waste.recoveryRate !== null && intel.waste.recoveryRate < 0.4 && intel.waste.totalT > 5) {
    const toRecover = intel.waste.totalT * 0.3;
    out.push({
      id: "WASTE-RECOVERY-LOW",
      title: "Waste recovery rate is low — a circular-economy case exists",
      module: "waste",
      layerLabel: "Business evidence → Decision intelligence",
      severity: 3,
      evidence: `Recovery rate ${(intel.waste.recoveryRate * 100).toFixed(0)}% across ${intel.waste.totalT.toFixed(1)} t generated; ${Math.max(0, intel.waste.totalT - intel.waste.divertedT).toFixed(1)} t leaves as landfill-bound streams.`,
      explain: [
        "Generated waste tonnages came from approved weighbridge/register records.",
        `Diverted tonnage (${intel.waste.divertedT.toFixed(1)} t) sets the recovery rate; the remainder defaults to landfill-based treatment in the inventory until treatment records prove otherwise.`,
      ],
      opportunityKey: "organics-composting",
      task: {
        kind: "missing-data",
        title: "Collect treatment-method evidence and set a recovery-rate target",
        detail: `Get the contractor's treatment breakdown (landfill / compost / recycling / incineration). Treatment records both shrink the inventory gap and start the organics diversion case.`,
        href: "/app/business",
        suggestedRole: "circular-economy",
        severity: 3,
      },
    });
  }

  /* ---------------- 8. Financial institution: investee data gaps (PCAF) ---------------- */
  if (company.isFinancial && typeof extras.financedT === "number" && extras.financedT >= 0) {
    out.push({
      id: "FINANCED-COVERAGE",
      title: `Financed emissions quantified: ${extras.financedT.toFixed(1)} tCO2e attributed (Cat 15)`,
      module: "finance",
      layerLabel: "Decision intelligence → Action & outcomes",
      severity: 2,
      evidence: `Attribution covers investees with usable equity/debt bases; investees without reported emissions were estimated (turnover × peer intensity) or skipped honestly.`,
      explain: [
        "Portfolio workspace computes attribution = outstanding / (investee equity + debt) per PCAF-style formulas.",
        "Where investee emissions are missing, the estimate is labelled and scores a 4–5 data quality.",
      ],
      task: {
        kind: "investee-request",
        title: "Request reported emissions from investees still on estimates",
        detail: `Emission requests go out with the portfolio table; each response upgrades the data-quality score and tightens the financed-emissions number.`,
        href: "/app/portfolio",
        suggestedRole: "esg-controller",
        severity: 2,
      },
    });
  }

  return out.sort((a, b) => a.severity - b.severity);
}

export const INSIGHT_SOURCE_PREFIX = "insight:";
