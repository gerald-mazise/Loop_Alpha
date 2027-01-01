/* ============================================================================
 * Loop Alpha — Central calculation engine
 * Pure functions: approved records → structured intelligence.
 * Every number is traceable to records; every emission factor used is
 * reported back with its basis so UIs can expose assumptions.
 * ========================================================================== */
import type {
  Company,
  CompanyDoc,
  EnergyInstrument,
  OperationalRecord,
  Scope3Screening,
} from "@/lib/domain";
import { METRICS } from "@/lib/metrics";
import { SC1_GROUP_LABEL } from "@/lib/ghg";
import { FactorOverride, factorFor } from "./factors";
import { computeInventory, type Inventory } from "./ghg";

const SRC_PRIORITY: Partial<Record<string, number>> = {
  "utility.electricity": 3,
  "utility.water": 3,
  "fuel.invoice": 3,
  "waste.invoice": 3,
  "invoice.supplier": 3,
  "materials.purchase": 3,
  "packaging.purchase": 3,
  "production.report": 3,
  "register.energy": 2,
  "register.water": 2,
  "register.fuel": 2,
  "waste.register": 2,
};

export interface MonthValue {
  month: string;
  value: number;
}

export interface Totals {
  metric: string;
  total: number;
  byMonth: Record<string, number>;
  spendTotal: number;
  count: number;
}

export interface Intel {
  months: string[];
  requestedMonths: string[];
  totals: Record<string, Totals>;
  energy: {
    gridKwh: number;
    dieselL: number;
    petrolL: number;
    lpgKg: number;
    energySpend: number;
    spendByMonth: Record<string, number>;
    gridByMonth: MonthValue[];
    intensityPerT: number | null;
    intensityUnit: string | null;
  };
  ghg: {
    scope1: number;
    scope2: number;
    scope3: number;
    total: number;
    byCategory: Array<{ category: string; tCO2e: number; basis: string; scope: 1 | 2 | 3 }>;
    byMonth: Record<string, number>;
    intensityPerT: number | null;
    intensityUnit: string | null;
    gridFactorUsed: { kgCO2ePerUnit: number; basis: string; factorClass: string } | null;
    locationBased: number;
    marketBased: number;
    /* expansion additions — legacy fields above stay stable for consumers */
    biogenic: number; // biogenic memo ledger (reported outside fossil totals)
    marketBasis: string; // how the market-based Scope 2 was derived
    notes: string[]; // engine notes (double-count guard, coverage caps, flags)
    byCatRows: Inventory["scope3"]["byCat"]; // full 15-category rows for the GHG workspace
    scope1ByGroup: Inventory["scope1"]["byGroup"]; // per-group breakdown for the GHG workspace
  };
  water: {
    withdrawal: number;
    borehole: number;
    municipal: number;
    discharge: number;
    recycled: number;
    consumptionApprox: number;
    spend: number;
    byMonth: Record<string, Record<string, number>>;
    reuseRatio: number | null;
    intensitySelf: number | null;
  };
  materials: {
    inputT: number;
    packagingT: number;
    outputT: number;
    rejectsT: number;
    rejectRate: number | null;
    materialEfficiency: number | null; // output / (output + rejects)
    spend: number;
    outputByMonth: MonthValue[];
  };
  waste: {
    organicT: number;
    generalT: number;
    recyclableT: number;
    hazardousT: number;
    sludgeT: number;
    totalT: number;
    divertedT: number;
    recoveryRate: number | null;
    disposalSpend: number;
    revenue: number;
    byMonth: Record<string, Record<string, number>>;
  };
  supply: {
    procurementSpend: number;
    spendByMonth: Record<string, number>;
  };
  financial: {
    energySpend: number;
    waterSpend: number;
    wasteSpend: number;
    procurementSpend: number;
    totalTrackedSpend: number;
    byMonth: Record<string, number>;
  };
  coverage: {
    recordCount: number;
    metricsPresent: string[];
    intensityBaseAvailable: boolean;
  };
}

const sum = <T,>(list: T[], get: (x: T) => number | undefined): number =>
  list.reduce((s, x) => s + (get(x) ?? 0), 0);

/** Optional intelligence inputs (energy instruments, screening, financed emissions, factor overrides). */
export interface IntelOpts {
  instruments?: EnergyInstrument[];
  screening?: Scope3Screening[];
  financedT?: number;
  overrides?: FactorOverride[];
}

export function computeIntel(
  company: Company,
  allRecords: OperationalRecord[],
  docs: CompanyDoc[] = [],
  opts: IntelOpts = {}
): Intel {
  const docsById = new Map(docs.map((d) => [d.id, d]));
  const priorityOf = (r: OperationalRecord): number => {
    for (const id of r.sourceDocIds) {
      const dt = docsById.get(id)?.docType;
      if (dt && SRC_PRIORITY[dt]) return SRC_PRIORITY[dt];
    }
    return 1;
  };
  const allApproved = allRecords.filter(
    (r) => r.companyId === company.id && r.status === "approved"
  );
  /* Dedupe: when two DIFFERENT source documents report the same metric+month
   * (commercial doc vs internal register), count only the highest-priority
   * document's records — reconciliation resolution can flip this, never
   * silently. Records from the same document always sum (line items). */
  let records: OperationalRecord[];
  {
    const groups = new Map<string, OperationalRecord[]>();
    for (const r of allApproved) {
      const key = `${r.metric}|${r.month}|${r.facilityId ?? ""}`;
      (groups.get(key) ?? groups.set(key, []).get(key)!).push(r);
    }
    const out: OperationalRecord[] = [];
    for (const group of groups.values()) {
      const byDoc = new Map<string, OperationalRecord[]>();
      for (const r of group) {
        const keyDoc = r.sourceDocIds[0] ?? `anon:${r.id}`;
        (byDoc.get(keyDoc) ?? byDoc.set(keyDoc, []).get(keyDoc)!).push(r);
      }
      let winner: OperationalRecord[] | null = null;
      let winPr = -1;
      for (const [docId, list] of byDoc) {
        const pr = docId.startsWith("anon:") ? 1 : Math.max(...list.map(priorityOf));
        if (pr > winPr) {
          winPr = pr;
          winner = list;
        }
      }
      if (winner) out.push(...winner);
    }
    records = out;
  }

  const months: string[] = Array.from(
    new Set(records.map((r) => r.month))
  ).sort();

  const companyMonths: string[] = [];
  {
    const start = company.periodStart.slice(0, 7);
    const end = company.periodEnd.slice(0, 7);
    let [y, m] = start.split("-").map(Number);
    const [ey, em] = end.split("-").map(Number);
    while (y < ey || (y === ey && m <= em)) {
      companyMonths.push(`${y}-${String(m).padStart(2, "0")}`);
      m += 1;
      if (m > 12) { m = 1; y += 1; }
    }
  }

  const totals: Record<string, Totals> = {};
  for (const r of records) {
    const t = (totals[r.metric] ??= {
      metric: r.metric,
      total: 0,
      byMonth: {},
      spendTotal: 0,
      count: 0,
    });
    const valid = isFinite(r.value) ? r.value : 0;
    t.total += valid;
    t.byMonth[r.month] = (t.byMonth[r.month] ?? 0) + valid;
    t.count += 1;
    if (r.amount !== undefined && isFinite(r.amount)) t.spendTotal += r.amount;
  }
  const T = (metric: string) => totals[metric];

  const outputT = T("production.output_t")?.total ?? 0;
  const intensityBase = company.industryId === "hospitality" && T("service.guest_nights")
    ? { value: T("service.guest_nights")!.total, unit: "guest-night" }
    : outputT > 0
    ? { value: outputT, unit: "t" }
    : null;

  const gridKwh = T("electricity.grid_kwh")?.total ?? 0;

  /* ---------------- GHG — inventory engine (single source of truth) ----------------
   * computeInventory classifies every record into exactly one place:
   * Scope 1 group (fossil) | biogenic memo | Scope 2 | one Scope 3 category.
   * Legacy names below (municipalM3, organicT, …) remain for the non-GHG sections. */
  const municipalM3 = T("water.municipal_m3")?.total ?? 0;
  const dischargeM3 = T("water.discharge_m3")?.total ?? 0;
  const generalLandfill: number = T("waste.general_t")?.total ?? 0;
  const organicT = T("waste.organic_t")?.total ?? 0;
  const divertedT = T("waste.diverted_t")?.total ?? 0;
  const recycledLandfill = T("waste.recyclable_t")?.total ?? 0;
  const packagingT = T("packaging.input_t")?.total ?? 0;

  const inventory: Inventory = computeInventory({
    company,
    records,
    instruments: opts.instruments,
    screening: opts.screening,
    financedT: opts.financedT,
    overrides: opts.overrides,
  });
  const scope1Tonnes = inventory.scope1.fossil;
  const scope2 = inventory.scope2.location; // legacy field = location-based
  const scope3 = inventory.scope3.total;
  const totalGhg = inventory.total;

  const byCategory: Intel["ghg"]["byCategory"] = [];
  const S1_GROUP_CATEGORY: Record<string, string> = {
    stationary: "Fuels (diesel, petrol, LPG) — stationary",
    mobile: "Mobile combustion (fuels)",
    process: "Process emissions (explosives, fertiliser)",
    fugitive: "Fugitive emissions",
    refrigerant: "Refrigerants",
    "fire-suppression": "Fire suppression",
  };
  const basisOf = (recs: OperationalRecord[]): string => {
    const seen = new Map<string, string>();
    for (const r of recs) {
      const f = factorFor(r.metric, company.market ?? "Other");
      if (f && !seen.has(f.name)) {
        seen.set(
          f.name,
          `${f.name} · ${f.kgCO2ePerUnit} kgCO2e/${f.unit}${f.factorClass === "illustrative" ? " (illustrative)" : ""}`
        );
      }
    }
    return Array.from(seen.values()).join(" · ") || "No factor mapped";
  };
  for (const [g, agg] of Object.entries(inventory.scope1.byGroup)) {
    if (agg.t <= 0) continue;
    byCategory.push({
      category: S1_GROUP_CATEGORY[g] ?? SC1_GROUP_LABEL[g] ?? g,
      tCO2e: agg.t,
      basis: basisOf(agg.records),
      scope: 1,
    });
  }
  if (inventory.scope1.biogenic > 0) {
    byCategory.push({
      category: "Biomass combustion (biogenic memo)",
      tCO2e: inventory.scope1.biogenic,
      basis: "Biogenic carbon reported outside the fossil inventory totals (reporting convention)",
      scope: 1,
    });
  }
  byCategory.push({
    category: "Electricity (grid)",
    tCO2e: inventory.scope2.location,
    basis: `Grid factor ${inventory.scope2.locationFactor.kgCO2ePerUnit} kg/kWh — ${inventory.scope2.locationFactor.basis}`,
    scope: 2,
  });
  for (const row of inventory.scope3.byCat) {
    if (row.tCO2e <= 0) continue;
    byCategory.push({
      category: `Cat ${row.cat} · ${row.short}`,
      tCO2e: row.tCO2e,
      basis: `${row.methodology}${row.status === "estimated" ? " — estimated" : ""}`,
      scope: 3,
    });
  }

  const ghgByMonth: Record<string, number> = { ...inventory.byMonth };
  for (const m of months) if (!(m in ghgByMonth)) ghgByMonth[m] = 0;

  /* ------------------------------ energy ------------------------------ */
  const dieselL = T("fuel.diesel_l")?.total ?? 0;
  const petrolL = T("fuel.petrol_l")?.total ?? 0;
  const lpgKg = T("fuel.lpg_kg")?.total ?? 0;
  const energySpend =
    (T("electricity.spend")?.spendTotal ?? 0) +
    (T("electricity.grid_kwh")?.spendTotal ?? 0) +
    (T("fuel.diesel_l")?.spendTotal ?? 0) +
    (T("fuel.petrol_l")?.spendTotal ?? 0) +
    (T("fuel.lpg_kg")?.spendTotal ?? 0) +
    (T("irrigation.m3")?.spendTotal ?? 0);
  const tariffPerKwh = company.currency === "KES" ? 15.4 : 0.17;
  const dieselUnitPrice = company.currency === "KES" ? 232 : 1.94;
  const lpgUnitPrice = company.currency === "KES" ? 345 : 2.4;
  const spendByMonth: Record<string, number> = {};
  for (const m of months) {
    const elecSpend =
      totals["electricity.spend"]?.byMonth[m] ??
      (totals["electricity.grid_kwh"]?.byMonth[m] ?? 0) * tariffPerKwh;
    spendByMonth[m] =
      elecSpend +
      (totals["fuel.diesel_l"]?.byMonth[m] ?? 0) * dieselUnitPrice +
      (totals["fuel.lpg_kg"]?.byMonth[m] ?? 0) * lpgUnitPrice;
  }

  /* ------------------------------ water ------------------------------ */
  const borehole = T("water.borehole_m3")?.total ?? 0;
  const waterWithdrawal = municipalM3 + borehole + (T("irrigation.m3")?.total ?? 0);
  const recycled = T("water.recycled_m3")?.total ?? 0;
  const consumptionApprox = Math.max(0, waterWithdrawal - dischargeM3 - recycled * 0.5) ;

  /* ------------------------------ financial ------------------------------ */
  const waterSpend = (T("water.municipal_m3")?.spendTotal ?? 0) + (T("water.spend")?.spendTotal ?? 0);
  const wasteSpend = T("waste.disposal_spend")?.spendTotal ?? T("waste.general_t")?.spendTotal ?? 0;
  const procurementSpend = T("spend.procurement")?.spendTotal ?? 0;
  const finByMonth: Record<string, number> = {};
  for (const m of months) {
    finByMonth[m] =
      (totals["electricity.grid_kwh"]?.byMonth[m] ?? 0) * gridFactorEquivCost(company) +
      (totals["fuel.diesel_l"]?.byMonth[m] ?? 0) * 1.94 +
      (totals["water.municipal_m3"]?.byMonth[m] ?? 0) * 0.98 +
      (totals["spend.procurement"]?.byMonth[m] ?? 0) * 0 +
      wasteSpend / Math.max(months.length, 1);
  }
  void finByMonth;

  const intel: Intel = {
    months,
    requestedMonths: companyMonths,
    totals,
    energy: {
      gridKwh,
      dieselL,
      petrolL,
      lpgKg,
      energySpend,
      spendByMonth,
      gridByMonth: months.map((m) => ({ month: m, value: totals["electricity.grid_kwh"]?.byMonth[m] ?? 0 })),
      intensityPerT: intensityBase && gridKwh > 0 ? gridKwh / intensityBase.value : null,
      intensityUnit: intensityBase ? `kWh per ${intensityBase.unit === "t" ? "tonne" : intensityBase.unit}` : null,
    },
    ghg: {
      scope1: scope1Tonnes,
      scope2,
      scope3,
      total: totalGhg,
      byCategory,
      byMonth: ghgByMonth,
      intensityPerT: intensityBase && totalGhg > 0 ? totalGhg / intensityBase.value : null,
      intensityUnit: intensityBase ? `tCO2e per ${intensityBase.unit === "t" ? "tonne" : intensityBase.unit}` : null,
      gridFactorUsed: {
        kgCO2ePerUnit: inventory.scope2.locationFactor.kgCO2ePerUnit,
        basis: inventory.scope2.locationFactor.basis,
        factorClass: inventory.scope2.locationFactor.factorClass,
      },
      locationBased: inventory.scope2.location,
      marketBased: inventory.scope2.market,
      biogenic: inventory.scope1.biogenic,
      marketBasis: inventory.scope2.marketFactor.basis,
      notes: inventory.notes,
      byCatRows: inventory.scope3.byCat,
      scope1ByGroup: inventory.scope1.byGroup,
    },
    water: {
      withdrawal: waterWithdrawal,
      borehole,
      municipal: municipalM3,
      discharge: dischargeM3,
      recycled,
      consumptionApprox,
      spend: waterSpend,
      byMonth: {},
      reuseRatio: waterWithdrawal > 0 ? (recycled + dischargeM3) / waterWithdrawal : null,
      intensitySelf: intensityBase && waterWithdrawal > 0 ? waterWithdrawal / intensityBase.value : null,
    },
    materials: {
      inputT: T("material.input_t")?.total ?? 0,
      packagingT,
      outputT,
      rejectsT: T("production.reject_t")?.total ?? 0,
      rejectRate:
        outputT + (T("production.reject_t")?.total ?? 0) > 0
          ? (T("production.reject_t")?.total ?? 0) / (outputT + (T("production.reject_t")?.total ?? 0))
          : null,
      materialEfficiency:
        outputT > 0 && (T("material.input_t")?.total ?? 0) > 0 ? outputT / (outputT + (T("material.input_t")?.total ?? 0)) : null,
      spend: (T("material.input_t")?.spendTotal ?? 0) + (T("packaging.input_t")?.spendTotal ?? 0),
      outputByMonth: months.map((m) => ({ month: m, value: totals["production.output_t"]?.byMonth[m] ?? 0 })),
    },
    waste: {
      organicT, generalT: generalLandfill, recyclableT: recycledLandfill,
      hazardousT: T("waste.hazardous_t")?.total ?? 0,
      sludgeT: T("waste.sludge_t")?.total ?? 0,
      totalT: organicT + generalLandfill + recycledLandfill + (T("waste.hazardous_t")?.total ?? 0) + (T("waste.sludge_t")?.total ?? 0),
      divertedT,
      recoveryRate:
        organicT + generalLandfill + recycledLandfill + (T("waste.hazardous_t")?.total ?? 0) > 0
          ? divertedT / Math.max(1e-9, organicT * 1 + generalLandfill + recycledLandfill + (T("waste.hazardous_t")?.total ?? 0))
          : null,
      disposalSpend: wasteSpend,
      revenue: T("waste.revenue")?.spendTotal ?? 0,
      byMonth: {},
    },
    supply: {
      procurementSpend,
      spendByMonth: totals["spend.procurement"]?.byMonth ?? {},
    },
    financial: {
      energySpend,
      waterSpend,
      wasteSpend,
      procurementSpend,
      totalTrackedSpend: energySpend + waterSpend + wasteSpend,
      byMonth: spendByMonth,
    },
    coverage: {
      recordCount: records.length,
      metricsPresent: Object.keys(totals).filter((k) => METRICS[k]),
      intensityBaseAvailable: intensityBase !== null,
    },
  };

  /* water by month mirror */
  for (const m of months) {
    intel.water.byMonth[m] = {
      municipal: totals["water.municipal_m3"]?.byMonth[m] ?? 0,
      borehole: totals["water.borehole_m3"]?.byMonth[m] ?? 0,
      discharge: totals["water.discharge_m3"]?.byMonth[m] ?? 0,
      recycled: totals["water.recycled_m3"]?.byMonth[m] ?? 0,
    };
    intel.waste.byMonth[m] = {
      organic: totals["waste.organic_t"]?.byMonth[m] ?? 0,
      general: totals["waste.general_t"]?.byMonth[m] ?? 0,
      recyclable: totals["waste.recyclable_t"]?.byMonth[m] ?? 0,
      hazardous: totals["waste.hazardous_t"]?.byMonth[m] ?? 0,
      sludge: totals["waste.sludge_t"]?.byMonth[m] ?? 0,
    };
  }

  return intel;
}

function gridFactorEquivCost(company: Company): number {
  return company.currency === "KES" ? 15.4 : 0.17;
}
