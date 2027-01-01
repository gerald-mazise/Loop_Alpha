/* ============================================================================
 * Loop Alpha — Opportunity & investment engine (pure)
 * Opportunities are DERIVED from approved records. Every assumption is
 * returned so UIs can flag illustrative inputs. Savings are computed from
 * measured data only; unverified prices are listed in `missingInfo`.
 * ========================================================================== */
import Decimal from "decimal.js";
import type { Opportunity } from "@/lib/domain";
import type { Intel } from "./intel";
import type { Company } from "@/lib/domain";

export interface Scenario {
  key: "conservative" | "realistic" | "optimistic";
  label: string;
  savingsMult: number;
  capexMult: number;
  note: string;
}

export const SCENARIOS: Scenario[] = [
  { key: "conservative", label: "Conservative", savingsMult: 0.6, capexMult: 1.15, note: "60% of modelled benefit · 15% capex overrun" },
  { key: "realistic", label: "Realistic", savingsMult: 1, capexMult: 1, note: "as modelled from your approved records" },
  { key: "optimistic", label: "Optimistic", savingsMult: 1.25, capexMult: 0.92, note: "125% benefit · best-quote capex" },
];

export interface FinanceResult {
  capex: number;
  annualNet: number;
  npv: number;
  /** percent, e.g. 24.5 — null when the cashflows never cross zero */
  irrPct: number | null;
  paybackMonths: number | null;
}

/** 10-year horizon, 12% discount rate default (both editable in the UI). */
export function simulate(capex: number, annualNet: number, opts: { years?: number; discountRate?: number } = {}): FinanceResult {
  const years = opts.years ?? 10;
  const rate = opts.discountRate ?? 0.12;
  const D = (n: number) => new Decimal(n);
  const flows: Decimal[] = [D(-capex)];
  for (let i = 0; i < years; i++) flows.push(D(annualNet));

  /* NPV */
  let npv = new Decimal(0);
  flows.forEach((f, i) => {
    npv = npv.plus(f.div(new Decimal(1).plus(rate).pow(i)));
  });

  /* IRR via bisection on [-0.9, 5] */
  const npvAt = (r: number) => flows.reduce((acc, f, i) => acc.plus(f.div(new Decimal(1 + r).pow(i))), new Decimal(0));
  const irr = (() => {
    let lo = -0.9;
    let hi = 5;
    let flop = Number(npvAt(lo));
    const fhip = Number(npvAt(hi));
    if (!isFinite(flop) || !isFinite(fhip) || flop * fhip > 0) return null;
    for (let k = 0; k < 80; k++) {
      const mid = (lo + hi) / 2;
      const fm = Number(npvAt(mid));
      if (flop * fm <= 0) hi = mid;
      else {
        lo = mid;
        flop = fm;
      }
    }
    const r = (lo + hi) / 2;
    return r > 0 && r < 5 ? r : null;
  })();

  const monthly = annualNet / 12;
  return {
    capex: Number(new Decimal(capex).toDecimalPlaces(0)),
    annualNet,
    npv: Number(npv.toDecimalPlaces(2)),
    irrPct: irr === null ? null : Number(new Decimal(irr * 100).toDecimalPlaces(1)),
    paybackMonths: monthly > 0 ? Math.ceil(capex / monthly) : null,
  };
}

/* ------------------------------ catalogue ------------------------------ */
export interface DerivedOpportunity {
  key: string;
  title: string;
  category: Opportunity["category"];
  problem: string;
  intervention: string;
  basedOn: string[]; // metric keys used
  unitBasis: string; // how the numbers were derived
  capex: number;
  annualSaving: number;
  extraRevenue: number;
  annualOpexChange: number;
  co2AvoidedT: number;
  complexity: Opportunity["complexity"];
  missingInfo: string[];
  nextSteps: string[];
  hasIllustrativeInput: boolean;
}

const YIELD_KWH_PER_KWP = 1580; // ≈4.3 sun-hours × 0.78 PR × 365
const CAPEX_PER_KWP = 1150;
const COMPOST_PRICE_PER_T = 25;
const PKG_PREMIUM_PCT = 9;
const SCRAP_REVENUE_PER_T = 180;

export function deriveOpportunities(company: Company, intel: Intel): DerivedOpportunity[] {
  const out: DerivedOpportunity[] = [];
  const monthsCount = Math.max(intel.months.length, 1);

  const hasIllustrative = (o: DerivedOpportunity, msg: string) => {
    o.missingInfo.push(msg);
    o.hasIllustrativeInput = true;
  };

  /* --- 1. rooftop solar PV --- */
  if (intel.energy.gridKwh > 0 && intel.months.length >= 3) {
    const annualSolarKwh = intel.energy.gridKwh * 0.30 * (12 / monthsCount);
    const kwp = annualSolarKwh / YIELD_KWH_PER_KWP;
    const o: DerivedOpportunity = {
      key: "solar-pv",
      title: "Rooftop solar PV — cut daytime grid draw",
      category: "energy",
      problem: `Your approved bills total ${fmt(intel.energy.gridKwh)} kWh of purchased electricity across ${intel.months.length} months. Daytime processing loads (chilling, pressing, packing) run exactly when the sun does.`,
      intervention:
        "Grid-tied rooftop PV sized to cover a conservative share of daytime load, with grid fallback (no batteries in v1). Generation offsets the most expensive daytime units first.",
      basedOn: ["electricity.grid_kwh", "electricity.spend"],
      unitBasis:
        `Sized from your metered kWh: annual solar = 30% of measured annual grid draw. Yield ${YIELD_KWH_PER_KWP.toLocaleString()} kWh per kWp/yr; capex US$${CAPEX_PER_KWP}/kWp for ≈${fmt(kwp, 0)} kWp.`,
      capex: Math.round(kwp * CAPEX_PER_KWP),
      annualSaving: 0,
      extraRevenue: 0,
      annualOpexChange: CAPEX_PER_KWP * kwp * 0.012, // O&M ≈1.2% capex/yr
      co2AvoidedT: Number(new Decimal(annualSolarKwh).times(intel.ghg.gridFactorUsed?.kgCO2ePerUnit ?? 0.45).div(1000).toDecimalPlaces(1)),
      complexity: "medium",
      missingInfo: [],
      nextSteps: ["Roof structural survey & shading assessment", "Request quotations from 2–3 installers", "Check net-metering rules with ZESA"],
      hasIllustrativeInput: false,
    };
    const tariff =
      (intel.totals["electricity.spend"]?.total ?? 0) > 0 && intel.energy.gridKwh > 0
        ? Number(new Decimal(intel.totals["electricity.spend"]!.total).div(intel.energy.gridKwh).toDecimalPlaces(3))
        : null;
    if (tariff === null) hasIllustrative(o, "Electricity tariff NOT measured from approved bills — assumed US$0.17/kWh. Upload spend-bearing bills to firm this up.");
    const annualSaving = annualSolarKwh * (tariff ?? 0.17) - o.annualOpexChange;
    o.annualSaving = Math.round(annualSaving);
    out.push(o);
  }

  /* --- 2. organics composting --- */
  const organicLandfillT = Math.max(0, intel.waste.organicT - Math.min(intel.waste.divertedT, intel.waste.organicT));
  if (organicLandfillT / monthsCount > 1) {
    const annualRemainingT = organicLandfillT * (12 / monthsCount);
    const o: DerivedOpportunity = {
      key: "organics-composting",
      title: "Windrow composting of remaining organics",
      category: "waste",
      problem: `${fmt(intel.waste.organicT, 1)} t of organics tracked in your registers, ${fmt(Math.min(intel.waste.divertedT, intel.waste.organicT), 1)} t already diverted — the remainder still leaves as waste.`,
      intervention:
        "Covered windrow composting (on-site or via a partner): dewater, blend with a carbon source, turn weekly. Output sold to farms or used in your own agronomy.",
      basedOn: ["waste.organic_t", "waste.diverted_t", "waste.disposal_spend"],
      unitBasis:
        `Volumes from your approved registers and invoices. Compost yield 45% of input; offtake price US$${COMPOST_PRICE_PER_T}/t (unverified).`,
      capex: 18000,
      annualSaving: 0,
      extraRevenue: 0,
      annualOpexChange: 4200,
      co2AvoidedT: Number(new Decimal(annualRemainingT).times(0.8).toDecimalPlaces(1)),
      complexity: "medium",
      missingInfo: [],
      nextSteps: ["Soil permeability test & site layout", "Confirm offtake with farms / landscapers", "EMA registration for on-site processing"],
      hasIllustrativeInput: false,
    };
    o.extraRevenue = Math.round(annualRemainingT * 0.45 * COMPOST_PRICE_PER_T);
    hasIllustrative(o, "Compost price assumed US$25/t — verify with a real offtake buyer.");
    const disposalPerT =
      intel.waste.disposalSpend > 0 && intel.waste.totalT > 0 ? intel.waste.disposalSpend / intel.waste.totalT : null;
    o.annualSaving = disposalPerT === null ? 0 : Math.round(disposalPerT * annualRemainingT * 0.9); // transport haircut
    if (disposalPerT === null) hasIllustrative(o, "Disposal tariff not yet tracked in approved invoices — savings exclude avoided landfill cost.");
    out.push(o);
  }

  /* --- 3. effluent reuse --- */
  if (intel.water.discharge > 0 && intel.water.municipal > 0) {
    const annualDischarge = intel.water.discharge * (12 / monthsCount);
    const annualMunicipal = intel.water.municipal * (12 / monthsCount);
    const municipalTariffMeasured =
      (intel.totals["water.spend"]?.total ?? 0) > 0 && intel.water.municipal > 0
        ? Number(new Decimal(intel.totals["water.spend"]!.total).div(intel.water.municipal).toDecimalPlaces(3))
        : null;
    const recovered = annualDischarge * 0.4;
    const o: DerivedOpportunity = {
      key: "water-reuse",
      title: "Polish final effluent for washdown reuse",
      category: "water",
      problem: `You discharge ${fmt(intel.water.discharge)} m³ while buying in ${fmt(intel.water.municipal)} m³ of municipal supply across ${intel.months.length} months — water leaves twice.`,
      intervention:
        "DAF + clarifier polishing returning a share of effluent to washdown duties (non product-contact), reducing municipal draw and effluent volume billed.",
      basedOn: ["water.municipal_m3", "water.discharge_m3", "water.spend"],
      unitBasis: `From approved bills & logs. Modelled: 40% of measured discharge recoverable, all-in municipal tariff ${municipalTariffMeasured ? "from bills" : "assumed US$0.98/m³"}.`,
      capex: 26000,
      annualSaving: Math.round(recovered * (municipalTariffMeasured ?? 0.98) * 1.15), // supply + effluent charge avoided
      extraRevenue: 0,
      annualOpexChange: 3600,
      co2AvoidedT: Number(new Decimal(recovered).times(0.708).div(1000).toDecimalPlaces(1)),
      complexity: "high",
      missingInfo: ["Effluent quality (BOD/COD, FOG) not yet tested — recovery share is a planning assumption until lab results arrive."],
      nextSteps: ["24h composite effluent sample to lab", "EMA trade-effluent conditions", "Vendor quotes for a DAF package"],
      hasIllustrativeInput: true,
    };
    if (municipalTariffMeasured === null) hasIllustrative(o, "Water tariff not measured from bills — assumed US$0.98/m³ all-in.");
    out.push(o);
  }

  /* --- 4. packaging mono-material swap --- */
  if (intel.materials.packagingT > 0 && outputT(intel) > 0) {
    const annualPkg = intel.materials.packagingT * (12 / monthsCount);
    const pkgSpend = intel.totals["packaging.input_t"]?.spendTotal ?? 0;
    const premiumCost = pkgSpend * (PKG_PREMIUM_PCT / 100) * (12 / monthsCount);
    const scrapRevenue = annualPkg * 0.22 * SCRAP_REVENUE_PER_T;
    const o: DerivedOpportunity = {
      key: "packaging-swap",
      title: "Shift packaging to recyclable mono-material",
      category: "materials",
      problem: `${fmt(intel.materials.packagingT, 1)} t of packaging purchased for ${fmt(outputT(intel), 0)} t of finished product — mixed-material formats depress scrap value and brand reset value.`,
      intervention:
        "Move the highest-volume SKUs to mono-material (PET or board) with an offtake agreement for clean scrap; join a producer-responsibility scheme.",
      basedOn: ["packaging.input_t", "packaging.spend", "production.output_t"],
      unitBasis: `Annualised from approved purchase records. Price premium ${PKG_PREMIUM_PCT}% vs scrap revenue US$${SCRAP_REVENUE_PER_T}/t at a 22% clean-scrap share (unverified).`,
      capex: 9000,
      annualSaving: Math.round(Math.max(0, scrapRevenue - premiumCost)),
      extraRevenue: Math.round(Math.max(0, scrapRevenue - premiumCost)),
      annualOpexChange: 0,
      co2AvoidedT: Number(new Decimal(annualPkg).times(0.35).toDecimalPlaces(1)),
      complexity: "medium",
      missingInfo: ["Packaging premium and scrap prices are screening assumptions — request real supplier quotes."],
      nextSteps: ["RFP to two packaging suppliers", "Confirm scrap offtake volumes", "Pilot on one SKU"],
      hasIllustrativeInput: true,
    };
    out.push(o);
  }

  return out;
}

function outputT(intel: Intel): number {
  return intel.materials.outputT || 0;
}

function fmt(n: number, digits = 0): string {
  return n.toLocaleString("en-US", { maximumFractionDigits: digits });
}

/** Store shape from a derived opportunity (stable id: opp-<key>). */
export function catalogueToRecords(companyId: string, list: DerivedOpportunity[], createdAt: number): Opportunity[] {
  return list.map((d) => {
    const annualNet = d.annualSaving + d.extraRevenue - d.annualOpexChange;
    return {
      id: `opp-${d.key}`,
      companyId,
      key: d.key,
      title: d.title,
      category: d.category,
      problem: d.problem,
      intervention: d.intervention,
      evidenceDocIds: [],
      evidenceNotes: [],
      basedOn: d.basedOn,
      capex: d.capex,
      annualOpexChange: d.annualOpexChange,
      annualSaving: d.annualSaving,
      extraRevenue: d.extraRevenue,
      co2AvoidedT: d.co2AvoidedT,
      paybackYears: d.capex > 0 && annualNet > 0 ? Number(new Decimal(d.capex).div(annualNet).toDecimalPlaces(2)) : -1,
      complexity: d.complexity,
      missingInfo: d.missingInfo,
      nextSteps: d.nextSteps,
      createdAt,
      isEstimate: true,
    } satisfies Opportunity;
  });
}
