/* ============================================================================
 * Loop Alpha — Emission factor library (versioned, sourced, transparent)
 *
 * INTEGRITY RULES (enforced by this library):
 *  1. Every factor carries `basis` (where the number comes from) and
 *     `factorClass`: "standard" = widely used combustion/technical default,
 *                    "illustrative" = placeholder that MUST be replaced
 *                            with a jurisdiction-specific factor before
 *                            any external reporting.
 *  2. No invented "official national factors". Zimbabwe/Kenya/etc grid
 *     factors are illustrative demo placeholders, clearly labelled.
 *  3. Vintage + geography recorded for every factor.
 *  4. Company-confirmed overrides live OUTSIDE this library (store state);
 *     this file stays immutable so a recalculation of history always
 *     resolved the same factors. Inventory runs snapshot which factor
 *     versions produced each result.
 * ========================================================================== */

export type FactorClass = "standard" | "illustrative";
export type FactorReview = "verified-by-source" | "illustrative" | "company-confirmed";

export interface EmissionFactor {
  key: string;
  appliesMetric: string; // metric key (or metric group)
  name: string;
  kgCO2ePerUnit: number;
  unit: string;
  scope: 1 | 2 | 3;
  gas: string;
  geography: string;
  vintage: string;
  version: string;
  basis: string;
  methodology?: string;
  uncertainty?: string;
  reviewStatus: FactorReview;
  factorClass: FactorClass;
  /** e.g. market-based solar claim, well-to-tank variant */
  variant?: "location" | "market" | "wtt" | string;
}

export const FACTORS: EmissionFactor[] = [
  /* ---------------------------- Grid electricity ---------------------------- */
  {
    key: "grid.zw.demo",
    appliesMetric: "electricity.grid_kwh",
    name: "Grid electricity — Zimbabwe (demo placeholder)",
    kgCO2ePerUnit: 0.45,
    unit: "kWh",
    scope: 2,
    gas: "CO2e",
    geography: "Zimbabwe",
    vintage: "demo-2026",
    version: "2.1",
    basis:
      "Illustrative demonstration factor. Zimbabwe's grid is dominated by hydro with varying coal/firepower backup, so the true grid factor is typically far lower than 0.45 — verify with ZESA/national data before reporting.",
    methodology: "Location-based: national grid average.",
    uncertainty: "High — illustrative placeholder",
    reviewStatus: "illustrative",
    factorClass: "illustrative",
    variant: "location",
  },
  {
    key: "grid.generic.demo",
    appliesMetric: "electricity.grid_kwh",
    name: "Grid electricity — generic (demo placeholder)",
    kgCO2ePerUnit: 0.7,
    unit: "kWh",
    scope: 2,
    gas: "CO2e",
    geography: "Global average",
    vintage: "demo-2026",
    version: "2.1",
    basis: "Illustrative demonstration factor for markets without a configured national factor. Replace before external reporting.",
    methodology: "Location-based: blended global average grid.",
    uncertainty: "High — illustrative placeholder",
    reviewStatus: "illustrative",
    factorClass: "illustrative",
    variant: "location",
  },

  /* ---------------------------- Scope 1 fuels ---------------------------- */
  {
    key: "diesel.combustion",
    appliesMetric: "fuel.diesel_l",
    name: "Diesel combustion (stationary & mobile)",
    kgCO2ePerUnit: 2.68,
    unit: "L",
    scope: 1,
    gas: "CO2e",
    geography: "Global default",
    vintage: "2024",
    version: "2.0",
    basis: "Standard combustion-based emission factor widely used by national inventories (≈2.68 kgCO2e/L).",
    methodology: "Fossil CO2 + CH4 + N2O from combustion.",
    uncertainty: "Low (fuel-class level)",
    reviewStatus: "verified-by-source",
    factorClass: "standard",
  },
  {
    key: "petrol.combustion",
    appliesMetric: "fuel.petrol_l",
    name: "Petrol / gasoline combustion",
    kgCO2ePerUnit: 2.31,
    unit: "L",
    scope: 1,
    gas: "CO2e",
    geography: "Global default",
    vintage: "2024",
    version: "2.0",
    basis: "Standard combustion-based emission factor widely used by national inventories (≈2.31 kgCO2e/L).",
    methodology: "Fossil CO2 + CH4 + N2O from combustion.",
    uncertainty: "Low (fuel-class level)",
    reviewStatus: "verified-by-source",
    factorClass: "standard",
  },
  {
    key: "lpg.combustion",
    appliesMetric: "fuel.lpg_kg",
    name: "LPG combustion",
    kgCO2ePerUnit: 1.55,
    unit: "kg",
    scope: 1,
    gas: "CO2e",
    geography: "Global default",
    vintage: "2024",
    version: "2.0",
    basis: "Standard combustion-based emission factor for LPG (≈1.55 kgCO2e/kg).",
    methodology: "Fossil CO2 + CH4 + N2O from combustion.",
    uncertainty: "Low (fuel-class level)",
    reviewStatus: "verified-by-source",
    factorClass: "standard",
  },
  {
    key: "firewood.combustion",
    appliesMetric: "fuel.firewood_t",
    name: "Firewood / biomass combustion — biogenic CO₂ (memo)",
    kgCO2ePerUnit: 1610,
    unit: "t",
    scope: 1,
    gas: "Biogenic CO2 (+ minor CH4/N2O)",
    geography: "Global default",
    vintage: "2024",
    version: "2.2",
    basis: "IPCC-style combustion factor per tonne of dry biomass. Biogenic CO₂ is reported in a separate memo ledger, never added into fossil Scope 1; the small non-biogenic CH4/N2O share remains within the illustrative factor for now.",
    methodology: "Biogenic carbon reporting convention — outside the fossil inventory totals.",
    uncertainty: "Medium",
    reviewStatus: "illustrative",
    factorClass: "illustrative",
    variant: "biogenic",
  },
  {
    key: "explosives.anfo.demo",
    appliesMetric: "explosives.used_t",
    name: "Bulk explosives (ANFO) — process emissions",
    kgCO2ePerUnit: 2400,
    unit: "t",
    scope: 1,
    gas: "CO2e",
    geography: "Global default",
    vintage: "demo-2026",
    version: "2.0",
    basis: "Illustrative demonstration factor covering production + use phase of bulk ANFO-type explosives. Replace with supplier data.",
    methodology: "Process emission screening factor.",
    uncertainty: "High — illustrative placeholder",
    reviewStatus: "illustrative",
    factorClass: "illustrative",
  },
  {
    key: "fertiliser.synthetic.demo",
    appliesMetric: "fertiliser.input_t",
    name: "Synthetic fertiliser application — process emissions",
    kgCO2ePerUnit: 3000,
    unit: "t",
    scope: 1,
    gas: "CO2e (incl. N2O)",
    geography: "Global default",
    vintage: "demo-2026",
    version: "2.0",
    basis: "Illustrative demonstration factor for synthetic nitrogen fertiliser incl. applied N2O. Replace with product-specific data.",
    methodology: "Process emission screening factor.",
    uncertainty: "High — illustrative placeholder",
    reviewStatus: "illustrative",
    factorClass: "illustrative",
  },

  /* ---------------- Scope 3 Cat 3 — fuel & energy upstream ---------------- */
  {
    key: "fuel.wtt.diesel.demo",
    appliesMetric: "fuel.diesel_l",
    name: "Diesel upstream (extraction→refining→transport)",
    kgCO2ePerUnit: 0.62,
    unit: "L",
    scope: 3,
    gas: "CO2e",
    geography: "Global average",
    vintage: "demo-2026",
    version: "2.1",
    basis: "Order-of-magnitude well-to-tank screening factor ≈23% of combustion. Upstream energy chain only — direct combustion is already counted in Scope 1 and is never duplicated here.",
    methodology: "Well-to-tank (WTT) upstream share.",
    uncertainty: "Medium-high — illustrative",
    reviewStatus: "illustrative",
    factorClass: "illustrative",
    variant: "wtt",
  },
  {
    key: "fuel.wtt.petrol.demo",
    appliesMetric: "fuel.petrol_l",
    name: "Petrol upstream (WTT)",
    kgCO2ePerUnit: 0.58,
    unit: "L",
    scope: 3,
    gas: "CO2e",
    geography: "Global average",
    vintage: "demo-2026",
    version: "2.1",
    basis: "Order-of-magnitude well-to-tank screening factor ≈25% of combustion. Upstream energy chain only — no duplication of Scope 1.",
    methodology: "Well-to-tank (WTT) upstream share.",
    uncertainty: "Medium-high — illustrative",
    reviewStatus: "illustrative",
    factorClass: "illustrative",
    variant: "wtt",
  },
  {
    key: "fuel.wtt.lpg.demo",
    appliesMetric: "fuel.lpg_kg",
    name: "LPG upstream (WTT)",
    kgCO2ePerUnit: 0.31,
    unit: "kg",
    scope: 3,
    gas: "CO2e",
    geography: "Global average",
    vintage: "demo-2026",
    version: "2.1",
    basis: "Order-of-magnitude well-to-tank screening factor ≈20% of combustion. Upstream only — no duplication of Scope 1.",
    methodology: "Well-to-tank (WTT) upstream share.",
    uncertainty: "Medium-high — illustrative",
    reviewStatus: "illustrative",
    factorClass: "illustrative",
    variant: "wtt",
  },

  /* ---------------- Scope 3 Cat 4/9 — freight ---------------- */
  {
    key: "freight.road.demo",
    appliesMetric: "freight.inbound_tkm",
    name: "Road freight (average regional HGV)",
    kgCO2ePerUnit: 0.098,
    unit: "t·km",
    scope: 3,
    gas: "CO2e",
    geography: "Regional average (Africa-approx.)",
    vintage: "demo-2026",
    version: "2.1",
    basis: "Screening factor for an average articulated roadhaul truck, load-adjusted. Mode-split refined versions should replace it.",
    methodology: "Distance × load method (activity data).",
    uncertainty: "Medium — illustrative",
    reviewStatus: "illustrative",
    factorClass: "illustrative",
  },

  /* ---------------- Scope 3 Cat 6 — travel ---------------- */
  {
    key: "travel.air.demo",
    appliesMetric: "travel.air_km",
    name: "Air travel (economy average, incl. uplifts)",
    kgCO2ePerUnit: 0.15,
    unit: "km",
    scope: 3,
    gas: "CO2e",
    geography: "Long-haul average",
    vintage: "demo-2026",
    version: "2.0",
    basis: "Blended economy passenger-km screening factor including non-CO2 radiative forcing uplift. Class-split refinement recommended.",
    methodology: "Passenger-distance method.",
    uncertainty: "Medium — illustrative",
    reviewStatus: "illustrative",
    factorClass: "illustrative",
  },
  {
    key: "travel.roadrail.demo",
    appliesMetric: "travel.road_km",
    name: "Business road & rail travel (blended)",
    kgCO2ePerUnit: 0.105,
    unit: "km",
    scope: 3,
    gas: "CO2e",
    geography: "Blended average",
    vintage: "demo-2026",
    version: "2.0",
    basis: "Blended screening factor for mixed car/taxi/rail journeys. Split by mode when claims allow.",
    methodology: "Passenger-distance method.",
    uncertainty: "Medium — illustrative",
    reviewStatus: "illustrative",
    factorClass: "illustrative",
  },
  {
    key: "travel.hotel.demo",
    appliesMetric: "travel.hotel_nights",
    name: "Hotel stay (per night)",
    kgCO2ePerUnit: 20,
    unit: "night",
    scope: 3,
    gas: "CO2e",
    geography: "Global average",
    vintage: "demo-2026",
    version: "2.0",
    basis: "Order-of-magnitude per-night stay factor. Replace with destination/country factors when booking data is detailed.",
    methodology: "Stay-nights method.",
    uncertainty: "High — illustrative",
    reviewStatus: "illustrative",
    factorClass: "illustrative",
  },

  /* ---------------- Scope 3 Cat 7 — commuting ---------------- */
  {
    key: "commuting.blend.demo",
    appliesMetric: "commuting.employee_km",
    name: "Employee commuting (blended modes)",
    kgCO2ePerUnit: 0.16,
    unit: "km",
    scope: 3,
    gas: "CO2e",
    geography: "Blended average",
    vintage: "demo-2026",
    version: "2.0",
    basis: "Blended screening factor over car/minibus/walk mix typical for the region. Privacy-conscious: aggregated passenger-km only, no individual travel data collected.",
    methodology: "Aggregated survey/dataset method (privacy-preserving).",
    uncertainty: "High — illustrative",
    reviewStatus: "illustrative",
    factorClass: "illustrative",
  },

  /* ---------------- Scope 3 Cat 5 — waste treatment ---------------- */
  {
    key: "waste.landfill.demo",
    appliesMetric: "waste.general_t|waste.treated_landfill_t",
    name: "Mixed waste to landfill",
    kgCO2ePerUnit: 500,
    unit: "t",
    scope: 3,
    gas: "CO2e",
    geography: "Global default",
    vintage: "demo-2026",
    version: "2.0",
    basis:
      "Screening factor for mixed municipal waste to landfill incl. methane over time (≈0.5 tCO2e/t). Composition-dependent — illustrative for this prototype.",
    methodology: "First-order-decay screening (treatment method: landfill).",
    uncertainty: "High — composition-dependent",
    reviewStatus: "illustrative",
    factorClass: "illustrative",
  },
  {
    key: "waste.organic.landfill.demo",
    appliesMetric: "waste.organic_t",
    name: "Food / organic waste to landfill",
    kgCO2ePerUnit: 800,
    unit: "t",
    scope: 3,
    gas: "CO2e",
    geography: "Global default",
    vintage: "demo-2026",
    version: "2.0",
    basis:
      "Screening factor for organics landfilled without gas capture (≈0.8 tCO2e/t over lifecycle). Composition-dependent — illustrative for this prototype.",
    methodology: "Decay screening (treatment method: landfill).",
    uncertainty: "High — composition-dependent",
    reviewStatus: "illustrative",
    factorClass: "illustrative",
  },
  {
    key: "waste.compost.demo",
    appliesMetric: "waste.treated_compost_t",
    name: "Organics composted / aerobic recovery",
    kgCO2ePerUnit: 100,
    unit: "t",
    scope: 3,
    gas: "CO2e (CH4/N2O only)",
    geography: "Global default",
    vintage: "demo-2026",
    version: "2.1",
    basis: "Non-CO2 only (CH4/N2O from windrow composting); the CO2 released is biogenic and reported separately from fossil totals.",
    methodology: "Treatment method: aerobic composting.",
    uncertainty: "Medium — illustrative",
    reviewStatus: "illustrative",
    factorClass: "illustrative",
  },
  {
    key: "waste.incineration.demo",
    appliesMetric: "waste.treated_incinerated_t",
    name: "Waste incinerated (fossil share)",
    kgCO2ePerUnit: 350,
    unit: "t",
    scope: 3,
    gas: "CO2e",
    geography: "Global default",
    vintage: "demo-2026",
    version: "2.1",
    basis: "Fossil-carbon share of mixed waste incinerated (plastics etc.). Illustrative without plant-specific data.",
    methodology: "Treatment method: incineration (energy % unknown).",
    uncertainty: "High — illustrative",
    reviewStatus: "illustrative",
    factorClass: "illustrative",
  },
  {
    key: "waste.hazardous.demo",
    appliesMetric: "waste.hazardous_t",
    name: "Hazardous waste (licensed treatment)",
    kgCO2ePerUnit: 1200,
    unit: "t",
    scope: 3,
    gas: "CO2e",
    geography: "Global default",
    vintage: "demo-2026",
    version: "2.1",
    basis: "Broad screening factor for licensed hazardous treatment routes. Highly route-specific — replace with contractor data.",
    methodology: "Treatment route screening.",
    uncertainty: "Very high — illustrative",
    reviewStatus: "illustrative",
    factorClass: "illustrative",
  },
  {
    key: "waste.recycling.processing.demo",
    appliesMetric: "waste.treated_recycled_t|waste.recyclable_t",
    name: "Recycling route — processing residues",
    kgCO2ePerUnit: 50,
    unit: "t",
    scope: 3,
    gas: "CO2e",
    geography: "Global default",
    vintage: "demo-2026",
    version: "2.1",
    basis: "Small emission share from collection + reprocessing residue. Does NOT claim avoided upstream production credits — those are reportable separately, outside this inventory.",
    methodology: "Treatment method: recycling (downstream processing share).",
    uncertainty: "Medium — illustrative",
    reviewStatus: "illustrative",
    factorClass: "illustrative",
  },
  {
    key: "water.supply_plus_treat.demo",
    appliesMetric: "water.municipal_m3",
    name: "Municipal water supply + on-site treatment (Cat 1 service)",
    kgCO2ePerUnit: 0.718,
    unit: "m³",
    scope: 3,
    gas: "CO2e",
    geography: "Global default",
    vintage: "demo-2026",
    version: "2.0",
    basis:
      "Order-of-magnitude factor for water supply and wastewater treatment energy (≈0.7 kgCO2e/m³ combined). Illustrative for this prototype.",
    methodology: "Service-purchase screening (Category 1: purchased services).",
    uncertainty: "Medium — illustrative",
    reviewStatus: "illustrative",
    factorClass: "illustrative",
  },
  {
    key: "water.discharge.demo",
    appliesMetric: "water.discharge_m3|waste.treated_wastewater_m3",
    name: "Wastewater discharge treatment",
    kgCO2ePerUnit: 0.708,
    unit: "m³",
    scope: 3,
    gas: "CO2e",
    geography: "Global default",
    vintage: "demo-2026",
    version: "2.0",
    basis: "Order-of-magnitude treatment-energy factor. Illustrative for this prototype.",
    methodology: "Service-purchase screening.",
    uncertainty: "Medium — illustrative",
    reviewStatus: "illustrative",
    factorClass: "illustrative",
  },

  /* ---------------- Scope 3 Cat 1/2/10 — materials & spend ---------------- */
  {
    key: "packaging.plastic.demo",
    appliesMetric: "packaging.input_t",
    name: "Plastic packaging material (upstream)",
    kgCO2ePerUnit: 2700,
    unit: "t",
    scope: 3,
    gas: "CO2e",
    geography: "Global default",
    vintage: "demo-2026",
    version: "2.0",
    basis: "Screening factor for virgin polymer production (≈2.7 tCO2e/t resin-equivalent). Illustrative — replace with supplier-specific data.",
    methodology: "Average-data method (material class).",
    uncertainty: "High — illustrative",
    reviewStatus: "illustrative",
    factorClass: "illustrative",
  },
  {
    key: "material.agro.demo",
    appliesMetric: "material.input_t",
    name: "Agricultural raw material inputs (upstream screening)",
    kgCO2ePerUnit: 620,
    unit: "t",
    scope: 3,
    gas: "CO2e",
    geography: "Global default",
    vintage: "demo-2026",
    version: "2.0",
    basis: "Blended upstream screening factor for mixed agricultural raw materials. Highly product dependent — illustrative for this prototype.",
    methodology: "Average-data method (material class).",
    uncertainty: "High — illustrative",
    reviewStatus: "illustrative",
    factorClass: "illustrative",
  },
  {
    key: "spend.c1.demo",
    appliesMetric: "spend.procurement|spend.tracking",
    name: "Category 1 — spend-based estimation factor",
    kgCO2ePerUnit: 0.21,
    unit: "currency-unit",
    scope: 3,
    gas: "CO2e",
    geography: "Blended economy average",
    vintage: "demo-2026",
    version: "2.1",
    basis: "Spend-based screening factor (≈0.21 kgCO2e per hand-currency unit of procurement). Only used when physical activity data is unavailable; every use is labelled estimated.",
    methodology: "Spend-based method (Category 1 fallback).",
    uncertainty: "Very high — illustrative",
    reviewStatus: "illustrative",
    factorClass: "illustrative",
  },
  {
    key: "spend.c2.demo",
    appliesMetric: "spend.equipment",
    name: "Category 2 — capital goods (spend-based)",
    kgCO2ePerUnit: 0.35,
    unit: "currency-unit",
    scope: 3,
    gas: "CO2e",
    geography: "Blended economy average",
    vintage: "demo-2026",
    version: "2.1",
    basis: "Spend-based screening factor for capital goods acquisition. Replace with supplier embodied-carbon declarations when available.",
    methodology: "Spend-based method (Category 2).",
    uncertainty: "Very high — illustrative",
    reviewStatus: "illustrative",
    factorClass: "illustrative",
  },
  {
    key: "spend.c10.demo",
    appliesMetric: "spend.processing",
    name: "Category 10 — third-party processing (spend-based)",
    kgCO2ePerUnit: 0.28,
    unit: "currency-unit",
    scope: 3,
    gas: "CO2e",
    geography: "Blended economy average",
    vintage: "demo-2026",
    version: "2.1",
    basis: "Spend-based screening factor for purchased downstream processing services.",
    methodology: "Spend-based method (Category 10).",
    uncertainty: "Very high — illustrative",
    reviewStatus: "illustrative",
    factorClass: "illustrative",
  },
  {
    key: "eol.mixed.demo",
    appliesMetric: "eol.product_t",
    name: "End-of-life treatment of sold products (blended)",
    kgCO2ePerUnit: 500,
    unit: "t",
    scope: 3,
    gas: "CO2e",
    geography: "Global default",
    vintage: "demo-2026",
    version: "2.1",
    basis: "Screening factor for a landfill-heavy end-of-life mix of mixed materials. Replace with product composition + disposal-route assumptions.",
    methodology: "Expected-EOL-scenario method.",
    uncertainty: "Very high — illustrative",
    reviewStatus: "illustrative",
    factorClass: "illustrative",
  },
];

/** Company-confirmed factor replacement (kept OUTSIDE the immutable library). */
export interface FactorOverride {
  metric: string;
  valueKgPerUnit: number;
  basis: string; // mandatory: where the number came from
  at: number;
}

const byMetric = new Map<string, EmissionFactor>();
for (const f of FACTORS) {
  if (!byMetric.has(f.appliesMetric.split("|")[0])) byMetric.set(f.appliesMetric.split("|")[0], f);
}

export function factorFor(
  metric: string,
  market: string,
  opts?: { variant?: string; overrides?: FactorOverride[] }
): EmissionFactor | undefined {
  /* Company-confirmed overrides always win (new calculation runs record them). */
  const ov = opts?.overrides?.find((o) => o.metric === metric);
  if (ov) {
    const base = factorFor(metric, market); // underlying standard/illustrative
    return base
      ? {
          ...base,
          key: `${base.key}+override`,
          kgCO2ePerUnit: ov.valueKgPerUnit,
          basis: ov.basis,
          factorClass: "illustrative",
          reviewStatus: "company-confirmed",
          vintage: "company-" + new Date(ov.at).toISOString().slice(0, 10),
          variant: (opts?.variant ?? base.variant ?? undefined) as EmissionFactor["variant"],
        }
      : base;
  }
  /* Grid electricity gets geography preference */
  if (metric === "electricity.grid_kwh") {
    const zimbabwe = market.toLowerCase().includes("zimbabwe") || market === "Zimbabwe";
    const km = market.toLowerCase().includes("kenya") || market === "Kenya";
    if (zimbabwe) {
      const zw = FACTORS.find((f) => f.key === "grid.zw.demo");
      if (zw) return zw;
    }
    if (km && FACTORS.find((f) => f.key === "grid.kenya.demo")) {
      return FACTORS.find((f) => f.key === "grid.kenya.demo");
    }
    const zwf = FACTORS.find((f) => f.key === "grid.zw.demo");
    const gen = FACTORS.find((f) => f.key === "grid.generic.demo");
    return market === "Other" || !zimbabwe ? (gen ?? zwf) : zwf;
  }
  if (opts?.variant) {
    const v = FACTORS.find((f) => f.appliesMetric.split("|").includes(metric) && f.variant === opts.variant);
    if (v) return v;
  }
  return byMetric.get(metric) ?? FACTORS.find((f) => f.appliesMetric.split("|").includes(metric));
}

/** Scope 2 grid factor selection (location-based). */
export function gridFactor(market: string): EmissionFactor {
  if (market === "Zimbabwe") {
    return FACTORS.find((f) => f.key === "grid.zw.demo")!;
  }
  return FACTORS.find((f) => f.key === "grid.generic.demo")!;
}

/** Share of induced generation lost in transmission & distribution (Screening). */
export const TD_LOSS_SHARE = 0.087;

/** Electricity consumed by a downstream party resolves to the grid factor. */
export function electricityLikeFactor(market: string): EmissionFactor {
  return gridFactor(market);
}

export function hasIllustrativeFactors(market: string): boolean {
  return FACTORS.filter((f) => f.factorClass === "illustrative").length > 0;
}
