/* ============================================================================
 * Loop Alpha — Synthetic company datasets
 * Deterministic, internally consistent monthly operational data per industry.
 * The SAME numbers drive:
 *   - the generated document pack (bills, registers, invoices)
 *   - quick-demo pre-approved records
 * So documents reconcile, and deliberate discrepancies are story-visible.
 * ========================================================================== */

export interface MonthlyRow {
  month: string; // yyyy-mm
  label: string; // "Jan 2026"
}

export interface FoodDataset {
  months: string[]; // yyyy-mm list 2026-01..2026-10
  labels: string[];
  electricity: {
    supplier: string;
    invoicePrefix: string;
    accountNo: string;
    meterNo: string;
    tariff: number; // USD/kWh
    rows: Array<{ month: string; kwh: number; amount: number; fixed: number; invoiceNo: string }>;
    /** register variant — deliberately differs from bills for reconciliation demo */
    registerKwh: Record<string, number>;
  };
  diesel: {
    station: string;
    invoiceAug: { no: string; date: string; litres: number; unitPrice: number };
    invoiceJul: { no: string; date: string; litres: number; unitPrice: number };
    logRows: Array<{ date: string; equipment: string; litres: number; hours: number }>;
    fleetLitres: number; // fleet diesel estimate (from fuel cards)
  };
  water: {
    supplier: string;
    accountNo: string;
    tariff: number;
    rows: Array<{ month: string; m3: number; amount: number }>;
    boreholeRows: Record<string, { m3: number; pumpHours: number; dischargeM3: number }>;
  };
  production: {
    rows: Array<{ month: string; outputT: number; rejectT: number; byProductT: number }>;
    products: Array<{ name: string; share: number }>;
  };
  materials: {
    fruitSupplier: string;
    sugarSupplier: string;
    rows: Record<string, { fruitT: number; sugarT: number }>;
    invoices: Array<{ no: string; date: string; supplier: string; item: string; qty: number; unit: string; unitPrice: number }>;
    fruitPricePerT: number;
    sugarPricePerT: number;
  };
  packaging: {
    supplier: string;
    monthlyT: Record<string, number>;
    unitPricePerTon: number;
    items: string[];
  };
  waste: {
    contractor: string;
    tariffGeneral: number;
    tariffSludge: number;
    organicSoldPricePerT: number; // to City Free Range / feedlot
    invoiceOct: { no: string; date: string; organicT: number /* differs from register */; generalT: number; sludgeT: number };
    registerRows: Record<string, { organicT: number; recyclableT: number; generalT: number; sludgeT: number; divertedT: number }>;
  };
  equipment: Array<{ name: string; make: string; powerKw: number; hoursYear: number; purchaseDate: string; purchasePrice: number }>;
  supplierInvoices: Array<{ no: string; date: string; supplier: string; description: string; amount: number }>;
  lpgMonthlyKg: Record<string, number>;
  /* ---- intelligence expansion: new evidence streams (all synthetic, labelled) ---- */
  expansion: {
    biomass: { supplier: string; rows: Record<string, { t: number; amount: number }>; note: string };
    treatment: { contractor: string; rows: Record<string, { landfillT: number; compostT: number; incineratedT: number; recycledT: number; wastewaterM3: number }>; note: string };
    freightIn: { rows: Record<string, { origin: string; mode: string; t: number; km: number; amount: number }> };
    distribution: { rows: Record<string, { destination: string; mode: string; t: number; km: number; amount: number }> };
    travel: { rows: Record<string, { airKm: number; roadKm: number; hotelNights: number; note?: string }> };
    commuting: { rows: Record<string, { passengerKm: number; employees: number; remoteShare: number }>; note: string };
    leased: Array<{ name: string; kind: string; monthlyKwh: number; landlord: string; leaseFrom: string; note: string }>;
    processing: { processor: string; rows: Record<string, { kWh: number; amount: number }>; note: string };
    solarPpa: { supplier: string; kind: "PPA" | "EAC" | "REC" | "I-REC" | "Green tariff" | "Supplier-specific factor"; kWhCovered: number; marketFactorKgPerKwh: number; year: string; ownershipNote: string; note: string };
    capexInvoices: Array<{ month: string; item: string; supplier: string; amount: number }>;
    supplierDeclarations: Array<{ supplier: string; material: string; factorKgPerT: number; year: number; boundary: string }>;
  };
}

/**
 * Mavambo Foods (Zimbabwe) — Jan–Oct 2026, all months internally consistent:
 * - electricity tariff implied from bills matches ZESA tariff structure
 * - organic waste ≈ 16% of fruit input
 * - borehole ≈ 40% of municipal use; discharge ≈ 65% of total withdrawal
 * - generator log crosses diesel invoices (with one intentional gap)
 */
export function mavamboDataset(): FoodDataset {
  const months = ["2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10"];
  const labels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct"];

  const kwh: Record<string, number> = {
    "2026-01": 21350, "2026-02": 19780, "2026-03": 18620, "2026-04": 16540, "2026-05": 14790,
    "2026-06": 13960, "2026-07": 14230, "2026-08": 15680, "2026-09": 17200, "2026-10": 26900,
    /* Oct anomaly — story: cold-room compressor 1 ran ~3 extra weeks in a degraded
     * state (bearing wear) before the inverter replacement went in; ELEC-SPIKE
     * insight, cost context and the Cat 2 capex invoice all reference it. */
  };
  const tariff = 0.17;
  const fixed = 0;
  const elecRows = months.map((m, idx) => ({
    month: m,
    kwh: kwh[m],
    amount: Math.round(kwh[m] * tariff + fixed),
    fixed,
    invoiceNo: `ZESA-2026-${String(442 + idx).padStart(5, "0")}`,
  }));

  // Internal register: Sep deliberately 16,900 vs bill 17,200 (load-shedding migration)
  const registerKwh: Record<string, number> = {};
  for (const m of months) registerKwh[m] = kwh[m];
  registerKwh["2026-09"] = 16900;

  // Production (finished product tonnes)
  const output: Record<string, number> = {
    "2026-01": 612, "2026-02": 588, "2026-03": 662, "2026-04": 579, "2026-05": 546,
    "2026-06": 585, "2026-07": 601, "2026-08": 628, "2026-09": 671, "2026-10": 643,
  };
  const rejectRate: Record<string, number> = { "2026-01": 0.031, "2026-02": 0.028, "2026-03": 0.03, "2026-04": 0.033, "2026-05": 0.037, "2026-06": 0.031, "2026-07": 0.034, "2026-08": 0.03, "2026-09": 0.041, "2026-10": 0.032 };

  const productionRows = months.map((m) => {
    const out = output[m];
    const rej = Math.round(out * rejectRate[m] * 10) / 10;
    const byP = Math.round(out * 0.94 * 10) / 10; // pulp & peel by-product
    return { month: m, outputT: out, rejectT: rej, byProductT: byP };
  });

  // Raw materials ≈ fruit such that organic waste ≈ 16% of fruit input
  const fruitT: Record<string, number> = {
    "2026-01": 948, "2026-02": 912, "2026-03": 1010, "2026-04": 880, "2026-05": 842,
    "2026-06": 906, "2026-07": 938, "2026-08": 972, "2026-09": 1034, "2026-10": 1018,
  };
  const sugarT: Record<string, number> = {
    "2026-01": 52.5, "2026-02": 48.0, "2026-03": 54.0, "2026-04": 46.5, "2026-05": 44.0,
    "2026-06": 47.0, "2026-07": 48.5, "2026-08": 51.0, "2026-09": 55.0, "2026-10": 52.5,
  };

  const fruitPrice = 268.0; // USD/t
  const sugarPrice = 912.0;

  // Waste — organic ≈ 16% of fruit input
  const wasteRegister: Record<string, { organicT: number; recyclableT: number; generalT: number; sludgeT: number; divertedT: number }> = {};
  const wasteInvoiceOrganic: Record<string, number> = {};
  for (const m of months) {
    const organic = Math.round(fruitT[m] * 0.16 * 10) / 10;
    const general = Math.round(output[m] * 0.044 * 10) / 10; // packaging discards misclassified
    const l_rate = 0.003 + ((["2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10"].indexOf(m) % 3) * 0.0009);
    const recyclable = Math.round(output[m] * l_rate * 10 + 0) / 10;
    const sludge = Math.round(14.4 + (months.indexOf(m) % 4) * 0.6);
    const diverted = Math.round((organic * 0.21 + recyclable * 0.86) * 10) / 10;
    wasteRegister[m] = { organicT: organic, recyclableT: recyclable, generalT: general, sludgeT: sludge, divertedT: diverted };
    // contractor invoice slightly over-reports organic in Oct (scale weight duty revisit)
    wasteInvoiceOrganic[m] = m === "2026-10" ? organic + 9.3 : organic;
  }

  const boreholeM3: Record<string, number> = {
    "2026-01": 2716, "2026-02": 2650, "2026-03": 2980, "2026-04": 2790, "2026-05": 2540,
    "2026-06": 2830, "2026-07": 2950, "2026-08": 3010, "2026-09": 3120, "2026-10": 3240,
  };

  const waterRows = months.map((m) => {
    const m3 = boreholeM3[m] * 1.48; // municipal ≈ 1.48× borehole (site balance)
    const r3 = Math.round(m3);
    return { month: m, m3: r3, amount: Math.round(r3 * 0.98 + 138) };
  });

  const boreholeRows: Record<string, { m3: number; pumpHours: number; dischargeM3: number }> = {};
  for (const m of months) {
    const total = waterRows.find((r) => r.month === m)!.m3 + boreholeM3[m];
    boreholeRows[m] = {
      m3: boreholeM3[m],
      pumpHours: Math.round(boreholeM3[m] / 22.5),
      dischargeM3: Math.round(total * 0.65),
    };
  }

  const lpgKg: Record<string, number> = {
    "2026-01": 386, "2026-02": 362, "2026-03": 398, "2026-04": 372, "2026-05": 351,
    "2026-06": 380, "2026-07": 371, "2026-08": 402, "2026-09": 421, "2026-10": 415,
  };

  const packagingMonthlyT: Record<string, number> = {};
  for (const m of months) packagingMonthlyT[m] = Math.round(output[m] * 0.062 * 10) / 10;

  return {
    months,
    labels,
    electricity: {
      supplier: "Zimbabwe Electricity Supply Authority",
      invoicePrefix: "ZESA-2026-0",
      accountNo: "0021-445-887",
      meterNo: "RG-441-22096",
      tariff,
      rows: elecRows,
      registerKwh,
    },
    diesel: {
      station: "Puma Energy Msasa Depot",
      invoiceAug: { no: "PM-88231", date: "2026-08-24", litres: 980, unitPrice: 1.94 },
      invoiceJul: { no: "PM-87640", date: "2026-07-18", litres: 1240, unitPrice: 1.94 },
      // generator log rows sum to 2,345 L (210 L more than the two invoices above)
      logRows: [
        { date: "2026-07-11", equipment: "Main generator (500 kVA)", litres: 385, hours: 42.5 },
        { date: "2026-07-25", equipment: "Main generator (500 kVA)", litres: 452, hours: 49.0 },
        { date: "2026-08-06", equipment: "Packhouse standby (220 kVA)", litres: 268, hours: 38.5 },
        { date: "2026-07-05", equipment: "Secondary genset (250 kVA)", litres: 520, hours: 58.5 },
        { date: "2026-08-19", equipment: "Main generator (500 kVA)", litres: 720, hours: 84.0 },
      ],
      fleetLitres: 1876,
    },
    water: {
      supplier: "City of Harare (Water & Sanitation)",
      accountNo: "WA-221-3098",
      tariff: 0.98,
      rows: waterRows,
      boreholeRows,
    },
    production: {
      rows: productionRows,
      products: [
        { name: "Orange juice drink (PET)", share: 0.42 },
        { name: "Apple & tropical blends", share: 0.27 },
        { name: "Tomato paste & sauces", share: 0.19 },
        { name: "Dried fruit snacks", share: 0.12 },
      ],
    },
    materials: {
      fruitSupplier: "Mutoko Horticulture Co-operative",
      sugarSupplier: "Tongahilla Sugar Merchants",
      rows: Object.fromEntries(months.map((m) => [m, { fruitT: fruitT[m], sugarT: sugarT[m] }])),
      invoices: [
        { no: "TP-20260-7708", date: "2026-08-14", supplier: "Tongahilla Sugar Merchants", item: "Refined white sugar", qty: 51.0, unit: "t", unitPrice: 912 },
        { no: "MH-INV-2026-2331", date: "2026-09-28", supplier: "Mutoko Horticulture Co-operative", item: "Fresh fruit mix (tomatoes & citrus)", qty: 48.6, unit: "t", unitPrice: 268 },
      ],
      fruitPricePerT: fruitPrice,
      sugarPricePerT: sugarPrice,
    },
    packaging: {
      supplier: "Chart Packaging Kenya Ltd",
      monthlyT: packagingMonthlyT,
      unitPricePerTon: 2260,
      items: ["PET preforms 0.5L", "Glass 340ml", "Cartons & labels"],
    },
    waste: {
      contractor: "Mbare Waste Co (Pvt) Ltd",
      tariffGeneral: 38.5,
      tariffSludge: 62.0,
      organicSoldPricePerT: 14.5,
      invoiceOct: { no: "MW-INV-2026-1088", date: "2026-10-30", organicT: wasteRegister["2026-10"].organicT + 9.3, generalT: wasteRegister["2026-10"].generalT, sludgeT: wasteRegister["2026-10"].sludgeT },
      registerRows: wasteRegister,
    },
    equipment: [
      { name: "Fruit washer & elevator", make: "Reflex AMB-3200", powerKw: 18.5, hoursYear: 2450, purchaseDate: "2022-03-14", purchasePrice: 38200 },
      { name: "Juice extractor line 1", make: "Frigomeccanica EX-40", powerKw: 45.0, hoursYear: 2380, purchaseDate: "2021-09-02", purchasePrice: 146000 },
      { name: "Juice extractor line 2", make: "Frigomeccanica EX-40", powerKw: 45.0, hoursYear: 2210, purchaseDate: "2023-02-17", purchasePrice: 154000 },
      { name: "Pasteuriser", make: "GBS-PAST-2400", powerKw: 60.0, hoursYear: 1980, purchaseDate: "2022-08-30", purchasePrice: 91000 },
      { name: "Cold storage compressor 1", make: "Bitzer GH-332", powerKw: 92.0, hoursYear: 4380, purchaseDate: "2019-05-21", purchasePrice: 121000, },
      { name: "Cold storage compressor 2 (new)", make: "Bitzer GH-332 (inverter)", powerKw: 76.0, hoursYear: 512, purchaseDate: "2026-07-09", purchasePrice: 48500 },
      { name: "Main generator 500 kVA", make: "Perkins 500kVA", powerKw: 400.0, hoursYear: 1290, purchaseDate: "2020-11-11", purchasePrice: 89500 },
      { name: "Main motor group (air compressor)", make: "Atlas Copco GA22", powerKw: 22.0, hoursYear: 3050, purchaseDate: "2021-04-08", purchasePrice: 27900 },
    ],
    supplierInvoices: [
      { no: "TP-20260-7708", date: "2026-08-14", supplier: "Tongahilla Sugar Merchants", description: "Refined white sugar — 51 t", amount: 46512 },
      { no: "MH-INV-2026-2331", date: "2026-09-28", supplier: "Mutoko Horticulture Co-operative", description: "Fruit & vegetable supply — weekly", amount: 13024.8 },
      { no: "CP-2711", date: "2026-09-12", supplier: "Chart Packaging Kenya Ltd", description: "PET preforms & printed cartons (Sep batch)", amount: 23918.4 },
      { no: "SP-08771", date: "2026-09-05", supplier: "SolarTech Zimbabwe", description: "Rooftop solar survey & design deposit", amount: 1250 },
      { no: "FM-45120", date: "2026-09-30", supplier: "Frimot Reagents", description: "Cleaning chemicals & CIP consumables", amount: 4372.5 },
      { no: "TW-22090", date: "2026-08-19", supplier: "TransWest Electrics", description: "Refrigeration plant service & refrigerant top-up R-404A (14.2 kg)", amount: 2865 },
    ],
    lpgMonthlyKg: lpgKg,
    expansion: (() => {
      /* --- biomass purchase ledger (boiler fuel, biogenic memo ledger) --- */
      const bioT: Record<string, number> = {
        "2026-01": 41.5, "2026-02": 39.0, "2026-03": 44.0, "2026-04": 38.5, "2026-05": 35.0,
        "2026-06": 36.5, "2026-07": 37.0, "2026-08": 40.0, "2026-09": 42.5, "2026-10": 41.0,
      };
      const biomassRows: Record<string, { t: number; amount: number }> = {};
      for (const m of months) biomassRows[m] = { t: bioT[m], amount: Math.round(bioT[m] * 38 + 120) };

      /* --- waste treatment records (reconcile with register + off-take receipts) --- */
      const treatmentRows: Record<string, { landfillT: number; compostT: number; incineratedT: number; recycledT: number; wastewaterM3: number }> = {};
      for (const m of months) {
        const w = wasteRegister[m];
        const landfill = Math.round((w.generalT + w.sludgeT * 0.75 + w.organicT * 0.79) * 10) / 10;
        const compost = Math.round(w.organicT * 0.21 * 10) / 10;
        const recycled = Math.round(w.recyclableT * 0.86 * 10) / 10;
        treatmentRows[m] = {
          landfillT: landfill,
          compostT: compost,
          incineratedT: 0,
          recycledT: recycled,
          wastewaterM3: boreholeRows[m].dischargeM3,
        };
      }

      /* --- inbound freight: fruit (Mutoko 262 km), sugar (Harare 44 km), packaging (Msasa 118 km) --- */
      const freightInRows: Record<string, { origin: string; mode: string; t: number; km: number; amount: number }> = {};
      for (const m of months) {
        const row = { fruitT: fruitT[m], sugarT: sugarT[m], packT: packagingMonthlyT[m] };
        const t = Math.round((row.fruitT + row.sugarT + row.packT) * 10) / 10;
        const km = Math.round((row.fruitT * 262 + row.sugarT * 44 + row.packT * 118) / Math.max(row.fruitT + row.sugarT + row.packT, 1) * 10) / 10;
        freightInRows[m] = { origin: "Mutoko / Harare / Msasa", mode: "road (HGV, load-adjusted)", t, km, amount: Math.round(t * km * 0.112) };
      }

      /* --- outbound distribution: finished goods to retail DCs (+ dried-fruit export) --- */
      const distributionRows: Record<string, { destination: string; mode: string; t: number; km: number; amount: number }> = {};
      for (const m of months) {
        const t = Math.round(productionRows.find((p) => p.month === m)!.outputT * 10) / 10;
        distributionRows[m] = { destination: "Retail DCs (Harare, Bulawayo, Beira)", mode: "road (3rd-party)", t, km: 338, amount: Math.round(t * 338 * 0.104) };
      }

      /* --- business travel: region trips only --- */
      const travelRows: Record<string, { airKm: number; roadKm: number; hotelNights: number; note?: string }> = {
        "2026-01": { airKm: 0, roadKm: 1640, hotelNights: 0 },
        "2026-02": { airKm: 0, roadKm: 1420, hotelNights: 2 },
        "2026-03": { airKm: 0, roadKm: 1980, hotelNights: 0 },
        "2026-04": { airKm: 2262, roadKm: 1760, hotelNights: 4, note: "Johannesburg buyer audit (2 flights)" },
        "2026-05": { airKm: 0, roadKm: 1290, hotelNights: 0 },
        "2026-06": { airKm: 0, roadKm: 1510, hotelNights: 1 },
        "2026-07": { airKm: 0, roadKm: 1732, hotelNights: 0 },
        "2026-08": { airKm: 1128, roadKm: 2210, hotelNights: 3, note: "Windhoek supplier meeting (1 flight)" },
        "2026-09": { airKm: 0, roadKm: 1985, hotelNights: 2 },
        "2026-10": { airKm: 0, roadKm: 1655, hotelNights: 0 },
      };

      /* --- commuting (aggregated; privacy-preserving) --- */
      const commutingRows: Record<string, { passengerKm: number; employees: number; remoteShare: number }> = {};
      for (const m of months) {
        commutingRows[m] = { passengerKm: Math.round(186 * 21.7 * 22.4), employees: 186, remoteShare: 0.07 };
      }

      const leasedAssets = [
        {
          name: "Mbare market satellite cold room",
          kind: "Refrigerated container",
          monthlyKwh: 8620,
          landlord: "Mbare Fresh Market Operators",
          leaseFrom: "2024",
          note: "Energy billed to Mavambo via sub-meter — NOT inside the company's own Scope 2 meter fleet (Cat 8).",
        },
      ];

      /* --- third-party processing (sun-drying of peel/by-product) --- */
      const processingRows: Record<string, { kWh: number; amount: number }> = {};
      for (const m of months) {
        const k = 5900 + (months.indexOf(m) % 3) * 420;
        processingRows[m] = { kWh: k, amount: Math.round(k * 0.09) };
      }

      const capexInvoices = [
        { month: "2026-07", item: "Cold storage compressor 2 — Bitzer GH-332 (inverter)", supplier: "TransWest Electrics", amount: 48500 },
        { month: "2026-08", item: "Compressor 1 teardown & bearing replacement (capital work)", supplier: "TransWest Electrics", amount: 6150 },
      ];

      return {
        biomass: { supplier: "Rusape Forestry Co-op", rows: biomassRows, note: "Firewood for the boiler — biogenic CO₂ (memo ledger, outside fossil Scope 1). FSC-free claim not asserted." },
        treatment: { contractor: "Mbare Waste Co (Pvt) Ltd", rows: treatmentRows, note: "Treatment-method records reconcile with generated tonnages; organics split mirrors off-take receipts." },
        freightIn: { rows: freightInRows, note: "Derived from registered supplier delivery runs; load-adjusted HGV screening factor applies." },
        distribution: { rows: distributionRows, note: "Third-party distribution contracts (Cat 9)." },
        travel: { rows: travelRows, note: "Company-vehicle travel is Scope 1; these are third-party travel modes." },
        commuting: { rows: commutingRows, note: "Aggregated survey-based estimate — labelled estimated, never employee-level." },
        leased: leasedAssets,
        processing: { processor: "SunDry Agro-processors", rows: processingRows, note: "Customer/processor energy on intermediate by-products (Cat 10)." },
        solarPpa: {
          supplier: "SolarTech Zimbabwe",
          kind: "PPA",
          kWhCovered: 35_000,
          marketFactorKgPerKwh: 0.024,
          year: "2026",
          ownershipNote: "Contracted PPA with on-site generation fraction (cap 35,000 kWh/yr); attribute transfer clause §4.2.",
          note: "Retirement/ownership evidence NOT yet checked — instrument stays out of market-based Scope 2 until verified in the GHG workspace.",
        },
        capexInvoices,
        supplierDeclarations: [
          {
            supplier: "Mutoko Horticulture Co-operative",
            material: "Fresh fruit mix (tomatoes & citrus)",
            factorKgPerT: 485,
            year: 2025,
            boundary: "Cradle-to-gate, Zimbabwe-grown, excl. last-mile haulage",
          },
        ],
      };
    })(),
  };
}

/** Utility: month label */
export function monthLabel(mm: string): string {
  const [y, m] = mm.split("-").map(Number);
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${names[(m ?? 1) - 1] ?? m} ${y}`;
}
