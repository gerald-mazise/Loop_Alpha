/* ============================================================================
 * Loop Alpha — GHG inventory engine (GHG Protocol Corporate + Scope 3 Std)
 *
 * One calculation, one source of truth:
 *   activity records → classification (scope/group/category) → factors →
 *   scoped results, data-quality, completeness and traceability.
 *
 * DOUBLE-COUNTING GUARD: every metric maps to exactly one place —
 *   Scope 1 combustion (fossil) | biogenic memo | Scope 2 | one Scope 3 category.
 * Cat 3 counts only WTT + T&D losses (never combustion or generation).
 * Cat 8/13 only assets whose energy is not already inside Scope 1/2.
 * ========================================================================== */
import type {
  CalculationRun,
  Company,
  CompanyDoc,
  EnergyInstrument,
  Investee,
  OperationalRecord,
  Portfolio,
  Scope1Group,
  Scope3Category,
  Scope3DataStatus,
  Scope3Screening,
} from "@/lib/domain";
import { METRICS } from "@/lib/metrics";
import { SC3_CATS, SC1_GROUP_LABEL, SC3_STATUS_LABEL, defaultScreening, sc3CatDef } from "@/lib/ghg";
import { FactorOverride, TD_LOSS_SHARE, factorFor, gridFactor, type EmissionFactor } from "./factors";

/* ------------------------------ DQ assessment ------------------------------ */

export interface DQResult {
  dims: Record<string, { score: number; note: string }>;
  avg: number; // 1 best → 5 worst
  label: "Good" | "Moderate" | "Needs data";
}

export function assessRecordDQ(r: OperationalRecord, company: Company, factor?: EmissionFactor): DQResult {
  const inPeriod = r.month >= company.periodStart.slice(0, 7) && r.month <= company.periodEnd.slice(0, 7);
  const estimated = r.evidence === "estimated" || r.ghg?.methodology === "estimate";
  const isSpend = METRICS[r.metric]?.unit === "currency";
  const tech = factor ? (factor.factorClass === "standard" ? 2 : 4) : 4;
  const geo = factor ? (/global|blended/i.test(factor.geography) ? 3 : factor.factorClass === "standard" ? 1 : 4) : 4;
  const dims: DQResult["dims"] = {
    tech: { score: tech, note: factor ? factor.name : "No factor mapped yet" },
    geo: { score: geo, note: factor ? factor.geography : "—" },
    temporal: { score: inPeriod ? 1 : 3, note: inPeriod ? "Inside reporting period" : "Outside reporting period" },
    completeness: { score: estimated ? 3 : 1, note: estimated ? "Covers a share of the activity" : "Full activity covered" },
    reliability: { score: r.evidence === "measured" || r.evidence === "extracted" ? 1 : 3, note: r.evidence },
    method: {
      score: isSpend ? 4 : estimated ? 3 : 1,
      note: isSpend ? "Spend-based estimate" : estimated ? "Estimation method" : "Activity-data method",
    },
  };
  const keys = Object.keys(dims);
  const avg = keys.reduce((s, k) => s + dims[k].score, 0) / keys.length;
  return {
    dims,
    avg: Math.round(avg * 100) / 100,
    label: avg <= 2 ? "Good" : avg <= 3 ? "Moderate" : "Needs data",
  };
}

/* ------------------------------ classification ------------------------------ */

export function recordScope(r: OperationalRecord): 1 | 2 | 3 {
  return METRICS[r.metric]?.scope ?? 3;
}

export function recordCat(r: OperationalRecord): Scope3Category | undefined {
  return r.ghg?.cat ?? METRICS[r.metric]?.ghgCat;
}

export function recordGroup(r: OperationalRecord): Scope1Group | undefined {
  return r.ghg?.group ?? METRICS[r.metric]?.scope1Group;
}

export function recordIsBiogenic(r: OperationalRecord): boolean {
  return r.ghg?.biogenic ?? (METRICS[r.metric]?.biogenic ?? false);
}

type Acc = { t: number; records: OperationalRecord[]; byMonth: Record<string, number> };

const emptyAcc = (): Acc => ({ t: 0, records: [], byMonth: {} });

function addMonth(acc: Acc, month: string, t: number) {
  acc.t += t;
  acc.byMonth[month] = (acc.byMonth[month] ?? 0) + t;
}

/* ------------------------------ engine ------------------------------ */

export interface Scope3CatRow {
  cat: Scope3Category;
  name: string;
  short: string;
  stream: "upstream" | "downstream";
  status: Scope3DataStatus;
  tCO2e: number;
  methodology: string;
  records: OperationalRecord[];
  factors: EmissionFactor[];
  dq: DQResult | null;
  notes: string[];
  byMonth: Record<string, number>;
}

export interface Inventory {
  scope1: { fossil: number; biogenic: number; byGroup: Record<string, { t: number; records: OperationalRecord[] }> };
  scope2: {
    location: number;
    market: number;
    locationFactor: EmissionFactor;
    marketFactor: { kgPerKwh: number; basis: string };
    coveredKwh: number;
    coveragePct: number;
    kWh: number;
    openInstruments: EnergyInstrument[];
  };
  scope3: { total: number; byCat: Scope3CatRow[]; byCatValue: Record<number, number> };
  total: number;
  byMonth: Record<string, number>;
  factorsUsed: EmissionFactor[];
  recordsUsed: number;
  notes: string[];
}

export interface InventoryArgs {
  company: Company;
  records: OperationalRecord[]; // approved records for the company
  instruments?: EnergyInstrument[];
  screening?: Scope3Screening[];
  financedT?: number; // Cat 15 financed emissions from the portfolio module
  overrides?: FactorOverride[];
}

const fmtK = (n: number): string =>
  n >= 1000 ? n.toLocaleString(undefined, { maximumFractionDigits: 0 }) : String(Math.round(n * 10) / 10);

const WTT: Record<string, string> = {
  "fuel.diesel_l": "fuel.wtt.diesel.demo",
  "fuel.petrol_l": "fuel.wtt.petrol.demo",
  "fuel.lpg_kg": "fuel.wtt.lpg.demo",
};

export function computeInventory(args: InventoryArgs): Inventory {
  const { company, records } = args;
  const instruments = args.instruments ?? [];
  const overrides = args.overrides ?? [];
  const market = company.market ?? "Other";
  const grid = gridFactor(market);
  const notes: string[] = [];
  const factorsUsed = new Map<string, EmissionFactor>();
  const keep = (f: EmissionFactor | undefined) => {
    if (f) factorsUsed.set(f.key, f);
    return f;
  };

  /* ------------- Scope 1 + biogenic + Scope 2 activity, per record ------------- */
  const s1ByGroup: Inventory["scope1"]["byGroup"] = {};
  const biogenicMonths: Record<string, number> = {};
  let biogenic = 0;
  const gridMonths: Record<string, number> = {};
  let gridKwh = 0;

  for (const r of records) {
    const def = METRICS[r.metric];
    if (!def) continue;
    if (r.ghg?.excludedDoubleCount) {
      notes.push(`${def.label}: excluded from carbon totals — already inside Scope 1/2 (double-count guard).`);
      continue;
    }
    const scope = recordScope(r);
    if (scope === 1) {
      if (recordIsBiogenic(r)) {
        const f = keep(factorFor(r.metric, market, { overrides }));
        const t = f ? (r.value * f.kgCO2ePerUnit) / 1000 : 0;
        biogenic += t;
        biogenicMonths[r.month] = (biogenicMonths[r.month] ?? 0) + t;
        continue;
      }
      const group = recordGroup(r) ?? "mobile";
      const f = keep(factorFor(r.metric, market, { overrides }));
      const t = f ? (r.value * f.kgCO2ePerUnit) / 1000 : 0;
      const b = (s1ByGroup[group] ??= { t: 0, records: [] });
      b.t += t;
      b.records.push(r);
    } else if (scope === 2) {
      gridKwh += r.value;
      gridMonths[r.month] = (gridMonths[r.month] ?? 0) + r.value;
    }
  }

  /* ------------- Scope 2: location vs market ------------- */
  const year = company.periodStart.slice(0, 4);
  const verified = instruments.filter((i) => i.verified);
  const open = instruments.filter((i) => !i.verified);
  const rawCovered = verified.filter((i) => i.year === year).reduce((s, i) => s + i.kWhCovered, 0);
  const coveredKwh = Math.min(rawCovered, gridKwh);
  if (rawCovered > gridKwh && gridKwh > 0) {
    notes.push(
      `Instrument coverage (${fmtK(rawCovered)} kWh) exceeds metered consumption (${fmtK(gridKwh)} kWh) for ${year} — capped at consumption; review the certificate count before any external claim.`
    );
  }
  const coveredWeighted = verified
    .filter((i) => i.year === year && i.kWhCovered > 0)
    .reduce((s, i) => s + i.marketFactorKgPerKwh * Math.min(i.kWhCovered, Math.max(0, coveredKwh)), 0);
  const location = (gridKwh * grid.kgCO2ePerUnit) / 1000;
  const marketVal = coveredKwh > 0 ? ((gridKwh - coveredKwh) * grid.kgCO2ePerUnit + coveredWeighted) / 1000 : location;
  const marketFactorKgPerKwh = coveredKwh > 0 ? coveredWeighted / coveredKwh : 0;
  if (open.length > 0) {
    notes.push(
      `${open.length} energy instrument(s) lack checked retirement/ownership evidence — they do NOT lower the market-based figure until that evidence is confirmed in the evidence workspace.`
    );
  }
  if (coveredKwh > 0) {
    notes.push(
      `Market-based Scope 2: ${fmtK(coveredKwh)} kWh covered by qualifying instruments; the residual ${fmtK(gridKwh - coveredKwh)} kWh sits at the residual grid factor ${grid.kgCO2ePerUnit} kg/kWh.`
    );
  }

  /* ------------- Scope 3 category accumulators ------------- */
  const catAcc: Record<Scope3Category, Acc | undefined> = {} as never;
  need(1); need(2); need(3); need(4); need(5); need(6); need(7); need(8); need(9); need(10); need(11); need(12); need(13); need(14); need(15);
  function need(n: Scope3Category) {
    if (!catAcc[n]) catAcc[n] = emptyAcc();
  }
  const acc = (cat: Scope3Category): Acc => catAcc[cat]!;

  const byMetricValue = (metric: string) => {
    const recs = records.filter((r) => r.metric === metric);
    return { v: recs.reduce((s, r) => s + r.value, 0), records: recs };
  };
  const byMetricSpend = (metric: string) => {
    const recs = records.filter((r) => r.metric === metric);
    return { v: recs.reduce((s, r) => s + (r.amount ?? r.value), 0), records: recs };
  };

  /* Cat 1 — purchased goods & services (activities) + water service */
  {
    const mat = byMetricValue("material.input_t");
    const pack = byMetricValue("packaging.input_t");
    const waterSup = byMetricValue("water.municipal_m3");
    const waterDis = byMetricValue("water.discharge_m3");
    if (mat.v + pack.v + waterSup.v + waterDis.v > 0) {
      const fm = keep(factorFor("material.input_t", market, { overrides }));
      const fp = keep(factorFor("packaging.input_t", market, { overrides }));
      const ws = keep(factorFor("water.municipal_m3", market, { overrides }));
      const wd = keep(factorFor("water.discharge_m3", market, { overrides }));
      for (const r of mat.records) addMonth(acc(1), r.month, (r.value * (fm?.kgCO2ePerUnit ?? 0)) / 1000);
      for (const r of pack.records) addMonth(acc(1), r.month, (r.value * (fp?.kgCO2ePerUnit ?? 0)) / 1000);
      for (const r of waterSup.records) addMonth(acc(1), r.month, (r.value * (ws?.kgCO2ePerUnit ?? 0)) / 1000);
      for (const r of waterDis.records) addMonth(acc(1), r.month, (r.value * (wd?.kgCO2ePerUnit ?? 0)) / 1000);
      acc(1).records = [...mat.records, ...pack.records, ...waterSup.records, ...waterDis.records];
    }
  }

  /* Cat 2 — capital goods: spend-based until supplier declarations exist. */
  {
    const eq = byMetricSpend("spend.equipment");
    if (eq.v > 0) {
      const f = keep(factorFor("spend.equipment", market, { overrides }));
      for (const r of eq.records) {
        const spend = r.amount ?? r.value;
        addMonth(acc(2), r.month, (spend * (f?.kgCO2ePerUnit ?? 0)) / 1000);
      }
      acc(2).records = eq.records;
    }
  }

  /* Cat 3 — fuel WTT + T&D losses (no combustion/generation duplication). */
  {
    let wttTotal = 0;
    const wttRecs: OperationalRecord[] = [];
    for (const metric of Object.keys(WTT)) {
      const m = byMetricValue(metric);
      if (m.v > 0) {
        const f = keep(factorFor(metric, market, { variant: "wtt", overrides }));
        for (const r of m.records) addMonth(acc(3), r.month, (r.value * (f?.kgCO2ePerUnit ?? 0)) / 1000);
        wttTotal += (m.v * (f?.kgCO2ePerUnit ?? 0)) / 1000;
        wttRecs.push(...m.records);
      }
    }
    if (gridKwh > 0) {
      const tdT = (gridKwh * grid.kgCO2ePerUnit * TD_LOSS_SHARE) / 1000;
      keep(grid);
      for (const [m, kwh] of Object.entries(gridMonths)) {
        addMonth(acc(3), m, (kwh * grid.kgCO2ePerUnit * TD_LOSS_SHARE) / 1000);
      }
      wttTotal += tdT;
    }
    if (wttRecs.length > 0 || gridKwh > 0) acc(3).records = wttRecs;
  }

  /* Cat 4 / Cat 9 — freight */
  {
    const inb = byMetricValue("freight.inbound_tkm");
    if (inb.v > 0) {
      const f = keep(factorFor("freight.inbound_tkm", market, { overrides }));
      for (const r of inb.records) addMonth(acc(4), r.month, (r.value * (f?.kgCO2ePerUnit ?? 0)) / 1000);
      acc(4).records = inb.records;
    }
    const out = byMetricValue("freight.outbound_tkm");
    if (out.v > 0) {
      const f = keep(factorFor("freight.outbound_tkm", market, { overrides }));
      for (const r of out.records) addMonth(acc(9), r.month, (r.value * (f?.kgCO2ePerUnit ?? 0)) / 1000);
      acc(9).records = out.records;
    }
  }

  /* Cat 5 — waste: treatment-method records when present, generated-screening fallback */
  {
    const treatmentFamilies: Array<{ metric: string; sub: string }> = [
      { metric: "waste.treated_landfill_t", sub: "landfill" },
      { metric: "waste.treated_compost_t", sub: "compost" },
      { metric: "waste.treated_incinerated_t", sub: "incineration" },
      { metric: "waste.treated_recycled_t", sub: "recycling" },
      { metric: "waste.treated_wastewater_m3", sub: "wastewater" },
    ];
    const treatmentRows: OperationalRecord[] = [];
    for (const fam of treatmentFamilies) {
      const m = byMetricValue(fam.metric);
      if (m.v > 0) {
        const f = keep(factorFor(fam.metric, market, { overrides }));
        for (const r of m.records) addMonth(acc(5), r.month, (r.value * (f?.kgCO2ePerUnit ?? 0)) / 1000);
        treatmentRows.push(...m.records);
      }
    }
    if (treatmentRows.length > 0) {
      acc(5).records = treatmentRows;
      /* generated vs treated gap note */
      const generated =
        byMetricValue("waste.general_t").v +
        byMetricValue("waste.organic_t").v +
        byMetricValue("waste.recyclable_t").v +
        byMetricValue("waste.sludge_t").v;
      const treatedKnown = byMetricValue("waste.treated_landfill_t").v + byMetricValue("waste.treated_compost_t").v + byMetricValue("waste.treated_incinerated_t").v + byMetricValue("waste.treated_recycled_t").v;
      if (generated > 0 && treatedKnown < generated * 0.95) {
        notes.push(
          `Waste treatment records document ${fmtK(treatedKnown)} t of ${fmtK(generated)} t generated — the remainder's treatment route is not yet evidenced; the gap is flagged rather than invented.`
        );
      }
    } else {
      const gen = {
        general: byMetricValue("waste.general_t"),
        organic: byMetricValue("waste.organic_t"),
        recyc: byMetricValue("waste.recyclable_t"),
        hazardous: byMetricValue("waste.hazardous_t"),
        sludge: byMetricValue("waste.sludge_t"),
        diverted: byMetricValue("waste.diverted_t"),
      };
      if (gen.general.v + gen.organic.v + gen.recyc.v + gen.hazardous.v + gen.sludge.v > 0) {
        const fGen = keep(factorFor("waste.general_t", market, { overrides }));
        const fOrg = keep(factorFor("waste.treated_landfill_t", market, { overrides }));
        const fRec = keep(factorFor("waste.recyclable_t", market, { overrides }));
        const fHaz = keep(factorFor("waste.hazardous_t", market, { overrides }));
        const organicLandfill = Math.max(0, gen.organic.v - Math.min(gen.diverted.v, gen.organic.v));
        for (const r of gen.general.records) addMonth(acc(5), r.month, (r.value * (fGen?.kgCO2ePerUnit ?? 0)) / 1000);
        for (const r of gen.organic.records) {
          const t = (r.value * (fOrg?.kgCO2ePerUnit ?? 0)) / 1000;
          const share = gen.organic.v > 0 ? Math.min(1, organicLandfill / gen.organic.v) : 0;
          addMonth(acc(5), r.month, t * share);
        }
        for (const r of gen.recyc.records) addMonth(acc(5), r.month, (r.value * (fRec?.kgCO2ePerUnit ?? 0)) / 1000);
        for (const r of gen.hazardous.records) addMonth(acc(5), r.month, (r.value * (fHaz?.kgCO2ePerUnit ?? 0)) / 1000);
        for (const r of gen.sludge.records) addMonth(acc(5), r.month, (r.value * (fOrg?.kgCO2ePerUnit ?? 0)) / 1000);
        acc(5).records = [...gen.general.records, ...gen.organic.records, ...gen.recyc.records, ...gen.hazardous.records, ...gen.sludge.records];
        notes.push("Cat 5 uses generated-waste screening with a landfill-share assumption until treatment-method records are collected.");
      }
    }
  }

  /* Cat 6 — business travel; Cat 7 — commuting */
  {
    const air = byMetricValue("travel.air_km");
    const road = byMetricValue("travel.road_km");
    const hotel = byMetricValue("travel.hotel_nights");
    const fa = keep(factorFor("travel.air_km", market, { overrides }));
    const fr = keep(factorFor("travel.road_km", market, { overrides }));
    const fh = keep(factorFor("travel.hotel_nights", market, { overrides }));
    for (const f of [
      { recs: air, f: fa },
      { recs: road, f: fr },
      { recs: hotel, f: fh },
    ]) {
      for (const r of f.recs.records) addMonth(acc(6), r.month, (r.value * (f.f?.kgCO2ePerUnit ?? 0)) / 1000);
    }
    if (air.records.length + road.records.length + hotel.records.length > 0) acc(6).records = [...air.records, ...road.records, ...hotel.records];

    const comm = byMetricValue("commuting.employee_km");
    if (comm.v > 0) {
      const f = keep(factorFor("commuting.employee_km", market, { overrides }));
      for (const r of comm.records) addMonth(acc(7), r.month, (r.value * (f?.kgCO2ePerUnit ?? 0)) / 1000);
      acc(7).records = comm.records;
    }
  }

  /* Cat 8 — upstream leased assets; Cat 13 — downstream leased */
  {
    const lEn = byMetricValue("leased.energy_kwh");
    const lFuel = byMetricValue("leased.fuel_l");
    const fFuel = keep(factorFor("leased.fuel_l", market, { overrides }) ?? factorFor("fuel.diesel_l", market, { overrides }));
    for (const r of lEn.records) addMonth(acc(8), r.month, (r.value * grid.kgCO2ePerUnit) / 1000);
    for (const r of lFuel.records) addMonth(acc(8), r.month, (r.value * (fFuel?.kgCO2ePerUnit ?? 0)) / 1000);
    if (lEn.records.length + lFuel.records.length > 0) {
      acc(8).records = [...lEn.records, ...lFuel.records];
      if (lEn.records.length) keep(grid);
      notes.push("Cat 8 counts only leased-asset energy not already reported inside Scope 1/2 — energy you buy and burn directly is excluded here.");
    }

    const ten = byMetricValue("tenant.energy_kwh");
    if (ten.v > 0) {
      keep(grid);
      for (const r of ten.records) addMonth(acc(13), r.month, (r.value * grid.kgCO2ePerUnit) / 1000);
      acc(13).records = ten.records;
    }
  }

  /* Cat 10 — processing; Cat 11 — use; Cat 12 — EOL; Cat 14 — franchises */
  {
    const procKwh = byMetricValue("processing.customer_kwh");
    const procSpend = byMetricSpend("spend.processing");
    if (procKwh.v + procSpend.v > 0) {
      keep(grid);
      const fs = keep(factorFor("spend.processing", market, { overrides }));
      for (const r of procKwh.records) addMonth(acc(10), r.month, (r.value * grid.kgCO2ePerUnit) / 1000);
      for (const r of procSpend.records) addMonth(acc(10), r.month, ((r.amount ?? r.value) * (fs?.kgCO2ePerUnit ?? 0)) / 1000);
      acc(10).records = [...procKwh.records, ...procSpend.records];
    }

    const use = byMetricValue("productuse.kwh");
    if (use.v > 0) {
      keep(grid);
      for (const r of use.records) addMonth(acc(11), r.month, (r.value * grid.kgCO2ePerUnit) / 1000);
      acc(11).records = use.records;
    }

    const eol = byMetricValue("eol.product_t");
    if (eol.v > 0) {
      const f = keep(factorFor("eol.product_t", market, { overrides }));
      for (const r of eol.records) addMonth(acc(12), r.month, (r.value * (f?.kgCO2ePerUnit ?? 0)) / 1000);
      acc(12).records = eol.records;
    }

    const fEn = byMetricValue("franchise.energy_kwh");
    const fFu = byMetricValue("franchise.fuel_l");
    const fFr = keep(factorFor("franchise.fuel_l", market, { overrides }) ?? factorFor("fuel.diesel_l", market, { overrides }));
    if (fEn.v + fFu.v > 0) {
      keep(grid);
      for (const r of fEn.records) addMonth(acc(14), r.month, (r.value * grid.kgCO2ePerUnit) / 1000);
      for (const r of fFu.records) addMonth(acc(14), r.month, (r.value * (fFr?.kgCO2ePerUnit ?? 0)) / 1000);
      acc(14).records = [...fEn.records, ...fFu.records];
    }
  }

  /* Cat 15 — investments (financed emissions from the portfolio module) */
  if (args.financedT && args.financedT > 0) {
    addMonth(acc(15), company.periodEnd.slice(0, 7), args.financedT);
    notes.push("Cat 15 financed emissions come from the investment workspace (PCAF-compatible attribution).");
  }

  /* ------------- build category rows ------------- */
  const screening = args.screening ?? [];
  const sRows: Scope3CatRow[] = SC3_CATS.map((def) => {
    const a = catAcc[def.cat] ?? emptyAcc();
    const recs = a.records;
    let status: Scope3DataStatus;
    let methodology: string;
    const rowNotes: string[] = [];
    if (def.cat === 3) {
      rowNotes.push("Excludes Scope 1 combustion and Scope 2 generation by design — only the upstream chain and T&D losses are counted here.");
    }
    if (def.cat === 5) {
      rowNotes.push("Waste generated is distinguished from waste actually treated by design.");
    }
    if (a.t > 0) {
      const anyEst = recs.some((r) => r.evidence === "estimated");
      const spendOnly = recs.length > 0 && recs.every((r) => METRICS[r.metric]?.unit === "currency");
      status = anyEst || spendOnly ? "estimated" : "quantified";
      methodology =
        spendOnly
          ? "Spend-based estimation (no physical activity data)"
          : anyEst
          ? "Activity data with estimation for the uncovered share"
          : "Activity-data method (evidence-backed)";
      if (def.cat === 1) methodology = spendOnly ? methodology : "Hybrid: physical quantities × material factors (+ purchased services)";
      if (def.cat === 2) rowNotes.push("Spend-based until supplier embodied-carbon declarations are on file.");
      if (def.cat === 3) methodology = "WTT fuel upstream + T&D losses";
      if (def.cat === 5 && recs.length > 0 && recs.some((r) => r.metric.startsWith("waste.treated_")))
        methodology = "Treatment-method records (route × quantity)";
      if (def.cat === 15) {
        methodology = "PCAF-compatible attribution (see Portfolio workspace)";
        status = anyEst ? "estimated" : "quantified";
      }
    } else {
      const rel = defaultScreening(def.cat, company.industryId);
      const scr = screening.find((x) => x.cat === def.cat);
      if (scr) {
        status = scr.status;
        methodology = scr.methodology ?? "—";
        if (scr.justification) rowNotes.push(scr.justification);
        if (scr.exclusionsNote) rowNotes.push(`Exclusion note: ${scr.exclusionsNote}`);
      } else if (rel.applicable) {
        status = "awaiting-data";
        methodology = "—"; // no method chosen yet: data first, then a method
        rowNotes.push("Screened relevant for this industry — activity data not collected yet.");
      } else {
        status = "not-applicable";
        methodology = "—";
        rowNotes.push("Screening did not flag this category for this industry (adjust the screening with a justification when excluding).");
      }
    }
    const factorKeysForCat: Record<number, string> = {
      1: "material.input_t",
      2: "spend.equipment",
      4: "freight.inbound_tkm",
      6: "travel.air_km",
      7: "commuting.employee_km",
      9: "freight.outbound_tkm",
      12: "eol.product_t",
    };
    let dq: DQResult | null = null;
    if (recs.length > 0) {
      const f = factorKeysForCat[def.cat] ? factorFor(factorKeysForCat[def.cat], market, { overrides }) : undefined;
      const aggs = recs.map((r) => assessRecordDQ(r, company, f));
      const avg = aggs.reduce((s, x) => s + x.avg, 0) / aggs.length;
      dq = { avg: Math.round(avg * 100) / 100, label: avg <= 2 ? "Good" : avg <= 3 ? "Moderate" : "Needs data", dims: {} };
    }
    const fForCat =
      def.cat === 15
        ? []
        : [...factorsUsed.values()].filter((f) =>
            f.appliesMetric.split("|").some((m) => (recs[0] ? m === recs[0].metric : false))
          );
    return {
      cat: def.cat,
      name: def.name,
      short: def.short,
      stream: def.stream,
      status,
      tCO2e: Math.round(a.t * 1000) / 1000,
      methodology,
      records: recs,
      factors: fForCat,
      dq,
      notes: rowNotes,
      byMonth: a.byMonth,
    };
  });

  const fossil = Object.entries(s1ByGroup).reduce((s, [, g]) => s + g.t, 0);
  const scope3Total = sRows.reduce((s, r) => s + r.tCO2e, 0);
  const total = fossil + location + scope3Total; // biogenic reported separately (memo)
  const byCatValue: Record<number, number> = {};
  for (const row of sRows) byCatValue[row.cat] = row.tCO2e;

  /* monthly totals (counted emissions only; biogenic memo stays outside) */
  const byMonth: Record<string, number> = {};
  for (const r of records) {
    if (r.ghg?.excludedDoubleCount) continue;
    const scope = recordScope(r);
    if (scope === 1 && recordIsBiogenic(r)) continue;
    const f = scope === 1 ? keep(factorFor(r.metric, market, { overrides })) : undefined;
    const t =
      scope === 1
        ? (r.value * (f?.kgCO2ePerUnit ?? 0)) / 1000
        : scope === 2
        ? (r.value * grid.kgCO2ePerUnit) / 1000
        : 0;
    if (t !== 0) byMonth[r.month] = (byMonth[r.month] ?? 0) + t;
  }
  for (const row of sRows) {
    if (row.cat === 15) continue; // period-end position keeps byMonth clean
    for (const [m, t] of Object.entries(row.byMonth)) byMonth[m] = (byMonth[m] ?? 0) + t;
  }

  return {
    scope1: { fossil, biogenic, byGroup: s1ByGroup },
    scope2: {
      location,
      market: marketVal,
      locationFactor: grid,
      marketFactor: {
        kgPerKwh: marketFactorKgPerKwh,
        basis:
          coveredKwh > 0
            ? `${fmtK(coveredKwh)} kWh covered by qualifying instruments (weighted ${marketFactorKgPerKwh.toFixed(3)} kg/kWh); residual mix at ${grid.kgCO2ePerUnit} kg/kWh.`
            : `No qualifying contractual instruments with retirement evidence — market-based equals location-based (residual mix ${grid.kgCO2ePerUnit} kg/kWh).`,
      },
      coveredKwh,
      coveragePct: gridKwh > 0 ? (coveredKwh / gridKwh) * 100 : 0,
      kWh: gridKwh,
      openInstruments: open,
    },
    scope3: { total: scope3Total, byCat: sRows, byCatValue },
    total,
    byMonth,
    factorsUsed: Array.from(factorsUsed.values()),
    recordsUsed: records.length,
    notes,
  };
}

/* ------------------------------ completeness ------------------------------ */

export interface CompletenessRow {
  cat: Scope3Category;
  name: string;
  stream: string;
  status: Scope3DataStatus;
  label: string;
  tCO2e: number;
}

export function completenessOf(inv: Inventory): CompletenessRow[] {
  return inv.scope3.byCat.map((row) => ({
    cat: row.cat,
    name: row.name,
    stream: row.stream,
    status: row.status,
    label: SC3_STATUS_LABEL[row.status],
    tCO2e: row.tCO2e,
  }));
}

/* ------------------------------ record trace ------------------------------ */

export interface TraceStep {
  title: string;
  detail: string;
  sub?: string;
  kind: "doc" | "extract" | "review" | "factor" | "formula" | "result" | "classification";
  meta?: string;
}

export function buildRecordTrace(
  r: OperationalRecord,
  docs: CompanyDoc[],
  company: Company,
  overrides?: FactorOverride[]
): TraceStep[] {
  const steps: TraceStep[] = [];
  const doc = docs.find((d) => d.id === r.sourceDocIds[0]);
  const market = company.market ?? "Other";
  const factor = factorFor(r.metric, market, { overrides });
  const def = METRICS[r.metric];
  if (doc) {
    steps.push({
      kind: "doc",
      title: `Document · ${doc.fileName}`,
      detail: `${doc.requirementName} — uploaded ${new Date(doc.uploadedAt).toLocaleDateString()}`,
      sub: `${doc.isSynthetic ? "Synthetic sample · " : ""}status: ${doc.status}`,
    });
    if (doc.extraction) {
      const fx = Object.entries(doc.extraction.fields)
        .slice(0, 4)
        .map(([k, v]) => `${k}: ${v?.display ?? String(v?.value ?? "")} (${Math.round((v?.confidence ?? 0) * 100)}%)`);
      steps.push({
        kind: "extract",
        title: "Extraction",
        detail: `${doc.extraction.method} · ${doc.extraction.rows.length} row(s) · confidence ${Math.round(doc.extraction.confidence * 100)}%`,
        sub: fx.join(" · "),
      });
    }
  }
  steps.push({
    kind: "review",
    title: "Approved activity record",
    detail: `${r.evidence} · approved ${r.approvedAt ? new Date(r.approvedAt).toLocaleDateString() : "—"}`,
    sub: r.notes ?? (r.sourceDocIds.length > 1 ? `${r.sourceDocIds.length} documents corroborate` : "Single-document evidence"),
  });
  if (factor) {
    steps.push({
      kind: "factor",
      title: `Factor · ${factor.name}`,
      detail: `${factor.kgCO2ePerUnit} kgCO2e/${factor.unit} · ${factor.geography} · vintage ${factor.vintage} · version ${factor.version}`,
      sub: factor.basis,
      meta: factor.factorClass,
    });
    steps.push({
      kind: "formula",
      title: "Calculation",
      detail: `${r.value.toLocaleString()} ${def?.unit ?? ""} × ${factor.kgCO2ePerUnit} kgCO2e/${factor.unit} = ${Math.round(r.value * factor.kgCO2ePerUnit).toLocaleString()} kgCO2e`,
      sub: r.metric === "electricity.grid_kwh" && factor.factorClass === "illustrative" ? "Grid factor is an illustrative placeholder — flagged until verified." : undefined,
    });
  }
  const scope = recordScope(r);
  const cat = recordCat(r);
  const group = recordGroup(r);
  steps.push({
    kind: "classification",
    title: "Inventory placement",
    detail: [
      scope === 1 ? `Scope 1${group ? ` — ${SC1_GROUP_LABEL[group] ?? group}` : ""}` : scope === 2 ? "Scope 2 (purchased energy)" : cat ? `Scope 3 — Cat ${cat}·${sc3CatDef(cat)?.short ?? ""}` : "Scope 3 (screening governs)",
      recordIsBiogenic(r) ? "biogenic — memo ledger" : "",
    ]
      .filter(Boolean)
      .join(" · "),
  });
  return steps;
}

/* ------------------------------ calculation run ------------------------------ */

export function inventoryDigest(args: InventoryArgs): string {
  const { company, records, financedT } = args;
  const instruments = args.instruments ?? [];
  const screening = args.screening ?? [];
  const overrides = args.overrides ?? [];
  const seed = [
    company.id,
    records.length,
    records.map((r) => `${r.metric}:${r.value}:${r.month}:${r.status}`).join("|"),
    instruments.map((i) => `${i.id}:${i.kWhCovered}:${i.verified ? 1 : 0}:${i.marketFactorKgPerKwh}`).join("|"),
    screening.map((s) => `${s.cat}:${s.status}:${s.applicable ? 1 : 0}:${s.justification ?? ""}`).join("|"),
    financedT ?? 0,
    overrides.map((o) => `${o.metric}:${o.valueKgPerUnit}`).join("|"),
  ].join("#");
  let h = 5381;
  for (let i = 0; i < seed.length; i++) h = ((h << 5) + h + seed.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

export function runFromInventory(args: InventoryArgs, inv: Inventory, trigger: string, at: number, id: string): CalculationRun {
  return {
    id,
    companyId: args.company.id,
    at,
    trigger,
    inputDigest: inventoryDigest(args),
    scope1Fossil: inv.scope1.fossil,
    scope1Biogenic: inv.scope1.biogenic,
    scope2Location: inv.scope2.location,
    scope2Market: inv.scope2.market,
    eacCoveredKwh: inv.scope2.coveredKwh,
    scope3ByCat: inv.scope3.byCatValue,
    total: inv.total,
    factorKeysUsed: inv.factorsUsed.map((f) => `${f.key}@${f.vintage}`),
    recordCount: inv.recordsUsed,
    notes: inv.notes,
  };
}

/* ------------------------------ snapshot helper ------------------------------ */

/** Build a preserved CalculationRun from the current inputs (factor versions + notes included). */
export function snapshotRun(
  args: InventoryArgs,
  trigger: string,
  id?: string,
  at: number = Date.now()
): CalculationRun {
  const inv = computeInventory(args);
  return runFromInventory(args, inv, trigger, at, id ?? `run-${at.toString(36)}-${Math.random().toString(36).slice(2, 6)}`);
}

/* ------------------------------ portfolio → Cat 15 (PCAF) ------------------------------ */

/** Financed emissions across the company's portfolios (PCAF-compatible). */
export function financedEmissions(
  portfolios: Portfolio[],
  investees: Investee[]
): { total: number; byInvestee: Array<{ investee: Investee; t: number; attribution: number; method: string }> } {
  const outBy: Array<{ investee: Investee; t: number; attribution: number; method: string }> = [];
  for (const inv of investees) {
    if (!portfolios.find((p) => p.id === inv.portfolioId)) continue;
    const hasReported = typeof inv.investeeS1 === "number" && typeof inv.investeeS2 === "number";
    let investeeTotal: number | null = null;
    let method = "reported (Scope 1+2";
    if (hasReported) {
      investeeTotal = (inv.investeeS1 as number) + (inv.investeeS2 as number);
      if (typeof inv.investeeS3 === "number") {
        investeeTotal += inv.investeeS3;
        method += " + 3";
      }
      method += ")";
    } else if (inv.turnover && inv.peerIntensity) {
      investeeTotal = (inv.turnover * inv.peerIntensity) / 1000; // turnover $m × intensity per $m
      method = "estimated (turnover × peer intensity)";
    }
    if (!investeeTotal) continue;
    let attribution = 0;
    let methodFull = method;
    const debtEquity = (inv.investeeEquityTotal ?? 0) + (inv.investeeDebtTotal ?? 0);
    if (inv.type === "project-finance" || inv.type === "business-loan" || inv.type === "trade-finance") {
      if (debtEquity > 0) {
        attribution = inv.outstanding / debtEquity;
        methodFull = `${method} · attribution = outstanding / (investee equity + debt)`;
      } else if (inv.equitySharePct !== undefined) {
        attribution = inv.equitySharePct / 100;
        methodFull = `${method} · simplified share (attribution data incomplete)`;
      }
    } else if (inv.investeeEquityTotal && inv.investeeEquityTotal > 0) {
      attribution = inv.outstanding / inv.investeeEquityTotal;
      methodFull = `${method} · attribution = outstanding / investee equity`;
    } else if (inv.equitySharePct !== undefined) {
      attribution = inv.equitySharePct / 100;
      methodFull = `${method} · simplified equity share`;
    }
    if (attribution <= 0 || !isFinite(attribution)) continue;
    outBy.push({ investee: inv, t: investeeTotal * attribution, attribution, method: methodFull });
  }
  return { total: outBy.reduce((s, x) => s + x.t, 0), byInvestee: outBy };
}
