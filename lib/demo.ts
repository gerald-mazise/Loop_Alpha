/* ============================================================================
 * Loop Alpha — Quick demo (investor mode)
 * Loads a fully pre-approved SYNTHETIC company (clearly labelled) so the
 * platform's outputs can be explored immediately. Records keep their
 * document provenance so reconciliation checks behave exactly as in the
 * guided (document-driven) path.
 * ========================================================================== */
import { useStore, uid } from "./store";
import { INDUSTRIES } from "./industries";
import { mavamboDataset } from "./synthetic/datasets";
import type { CompanyDoc, EnergyInstrument, OperationalRecord, Scope3Screening, Scope3Category, TeamMember } from "./domain";
import { RecordFactory } from "./synthetic/toRecordFactory";
import { ROLES, defaultResponsibilities } from "./roles";
import { defaultScreening } from "./ghg";
import { computeInventory, runFromInventory } from "./calc/ghg";

export async function quickDemo() {
  const store = useStore.getState();
  await store.resetAll();

  const cfg = INDUSTRIES.food;
  const company = { ...cfg.syntheticCompany, id: uid(), createdAt: Date.now() };
  const ds = mavamboDataset();
  const factory = new RecordFactory(company);

  /* ------------------------------ documents ------------------------------ */
  const docs: CompanyDoc[] = [];
  const docIds: Record<string, string[]> = {};
  let n = 0;
  const mkDoc = (
    key: string,
    requirementId: string,
    fileName: string,
    mimeType = "application/pdf"
  ): string[] => {
    const req = cfg.requirements.find((r) => r.id === requirementId);
    const id = `qd-${++n}`;
    docs.push({
      id,
      companyId: company.id,
      requirementId,
      requirementName: req?.name ?? requirementId,
      docType: req?.docType ?? "other",
      fileName,
      mimeType,
      sizeBytes: 12_400 + n * 137,
      uploadedAt: Date.now() - (40 - n) * 60_000,
      status: "approved",
      pipelineStage: 10,
      isSynthetic: true,
      notes: "Synthetic pre-loaded document (quick demo).",
    });
    const list = (docIds[key] ??= []);
    list.push(id);
    return list;
  };

  ds.electricity.rows.forEach((r, i) =>
    mkDoc(`bill-${r.month}`, "food.elec-bills", `ZESA-electricity-bill-${r.month}.pdf`, "application/pdf")
  );
  void mkDoc("energy-register", "food.energy-register", "Mavambo-energy-register-Jan-Oct-2026.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  const invIds = mkDoc("diesel-invoices", "food.diesel-invoices", "Puma-diesel-invoices-Jul-Aug-2026.pdf", "application/pdf");
  void mkDoc("generator-log", "food.generator-log", "Generator-fuel-log-Jul-Aug-2026.csv", "text/csv");
  void mkDoc("water-bills", "food.water-bills", "City-of-Harare-water-bills-2026.pdf", "application/pdf");
  void mkDoc("borehole-log", "food.borehole-log", "Borehole-abstraction-log-2026.csv", "text/csv");
  void mkDoc("production", "food.production-report", "Production-report-Jan-Oct-2026.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  void mkDoc("materials", "food.materials-purchases", "Raw-materials-purchases-2026.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  void mkDoc("packaging", "food.packaging", "Packaging-purchases-2026.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  void mkDoc("waste-invoice", "food.waste-invoice", "Mbare-WasteCo-invoice-Oct-2026.pdf", "application/pdf");
  void mkDoc("waste-register", "food.waste-register", "Mavambo-waste-register-2026.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  void mkDoc("offtake", "food.recycling-recipe", "Organic-offtake-receipts-2026.pdf", "application/pdf");
  void mkDoc("supplier-invoices", "food.supplier-invoices", "Supplier-invoices-Aug-Sep-2026.pdf", "application/pdf");
  void mkDoc("equipment", "food.equipment-register", "Equipment-register-2026.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  void mkDoc("licence", "food.licence", "EMA-effluent-permit-2026-2027.pdf", "application/pdf");
  void mkDoc("policy", "food.policy", "Environmental-policy-signed.pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");

  /* ---- expansion documents (Scope 3 streams; stage 8/9 requirements) ---- */
  void mkDoc("biomass-ledger", "sc3.food.biomass", "Rusape-Forestry-firewood-ledger-2026.pdf", "application/pdf");
  void mkDoc("waste-treatment", "sc3.food.waste-treatment", "Mbare-WasteCo-treatment-register-2026.csv", "text/csv");
  void mkDoc("freight-in", "sc3.food.freight-in", "Supplier-freight-records-2026.csv", "text/csv");
  void mkDoc("distribution", "sc3.food.freight-out", "Distribution-run-records-2026.csv", "text/csv");
  void mkDoc("travel-register", "sc3.food.travel", "Business-travel-register-2026.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  void mkDoc("commuting", "sc3.food.commuting", "Commuting-survey-aggregated-2026.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  void mkDoc("leased-register", "sc3.food.leased", "Leased-assets-usage-register-2026.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  void mkDoc("processing", "sc3.food.processing", "SunDry-processing-usage-2026.csv", "text/csv");
  void mkDoc("renewable-contract", "sc3.food.renewable-contract", "SolarTech-PPA-signed-clauses.pdf", "application/pdf");
  void mkDoc("capex-invoices", "sc3.food.eq-invoices", "TransWest-capex-invoices-2026.pdf", "application/pdf");
  void mkDoc("supplier-decl", "sc3.food.supplier-decl", "Mutoko-Coop-environmental-declaration-2025.pdf", "application/pdf");

  /* ------------------------------ records ------------------------------ */
  const records: OperationalRecord[] = [];
  const months = ds.months;
  const mk = (a: Parameters<RecordFactory["make"]>[0]) => records.push(factory.make(a));

  for (const row of ds.electricity.rows) {
    mk({
      metric: "electricity.grid_kwh",
      value: row.kwh,
      month: row.month,
      sourceDocIds: docIds[`bill-${row.month}`],
      sourceDoc: `ZESA-electricity-bill-${row.month}.pdf`,
      amount: row.amount,
    });
    mk({
      metric: "electricity.spend",
      value: row.amount,
      month: row.month,
      sourceDocIds: docIds[`bill-${row.month}`],
      sourceDoc: `ZESA-electricity-bill-${row.month}.pdf`,
    });
  }
  /* CONFLICT SEED 1: Sep register reads 16,900 kWh vs the bill's 17,200 kWh */
  mk({
    metric: "electricity.grid_kwh",
    value: ds.electricity.registerKwh["2026-09"],
    month: "2026-09",
    sourceDocIds: docIds["energy-register"],
    sourceDoc: "Mavambo-energy-register-Jan-Oct-2026.xlsx",
  });

  for (const row of ds.water.rows) {
    mk({
      metric: "water.municipal_m3",
      value: row.m3,
      month: row.month,
      sourceDocIds: docIds["water-bills"],
      sourceDoc: "City-of-Harare-water-bills-2026.pdf",
      amount: row.amount,
    });
    mk({
      metric: "water.spend",
      value: row.amount,
      month: row.month,
      sourceDocIds: docIds["water-bills"],
      sourceDoc: "City-of-Harare-water-bills-2026.pdf",
    });
  }
  for (const m of months) {
    const bh = ds.water.boreholeRows[m];
    mk({ metric: "water.borehole_m3", value: bh.m3, month: m, sourceDocIds: docIds["borehole-log"], sourceDoc: "Borehole-abstraction-log-2026.csv" });
    mk({ metric: "water.discharge_m3", value: bh.dischargeM3, month: m, sourceDocIds: docIds["borehole-log"], sourceDoc: "Borehole-abstraction-log-2026.csv" });
    mk({ metric: "fuel.lpg_kg", value: ds.lpgMonthlyKg[m], month: m, sourceDocIds: docIds["energy-register"], sourceDoc: "Mavambo-energy-register-Jan-Oct-2026.xlsx", amount: ds.lpgMonthlyKg[m] * 2.4 });
  }

  /* Diesel: invoices (Jul/Aug), generator log (conflict seed 2), fleet (est.) */
  mk({ metric: "fuel.diesel_l", value: ds.diesel.invoiceJul.litres, month: "2026-07", sourceDocIds: invIds, sourceDoc: "Puma-diesel-invoices-Jul-Aug-2026.pdf", amount: ds.diesel.invoiceJul.litres * ds.diesel.invoiceJul.unitPrice });
  mk({ metric: "fuel.diesel_l", value: ds.diesel.invoiceAug.litres, month: "2026-08", sourceDocIds: invIds, sourceDoc: "Puma-diesel-invoices-Jul-Aug-2026.pdf", amount: ds.diesel.invoiceAug.litres * ds.diesel.invoiceAug.unitPrice });
  const logJul = ds.diesel.logRows.filter((r) => r.date.startsWith("2026-07")).reduce((s, r) => s + r.litres, 0);
  const logAug = ds.diesel.logRows.filter((r) => r.date.startsWith("2026-08")).reduce((s, r) => s + r.litres, 0);
  mk({ metric: "fuel.diesel_l", value: logJul, month: "2026-07", sourceDocIds: docIds["generator-log"], sourceDoc: "Generator-fuel-log-Jul-Aug-2026.csv" });
  mk({ metric: "fuel.diesel_l", value: logAug, month: "2026-08", sourceDocIds: docIds["generator-log"], sourceDoc: "Generator-fuel-log-Jul-Aug-2026.csv" });
  const fleetShare = ds.diesel.fleetLitres / 10;
  for (const m of months) {
    mk({
      metric: "fuel.diesel_l",
      value: Math.round(fleetShare),
      month: m,
      sourceDocIds: [], // fleet fuel-card summaries (no document in pack — honest estimate)
      sourceDoc: "Fleet fuel-card summaries (no document — estimate)",
      evidence: "estimated",
    });
  }

  for (const row of ds.production.rows) {
    mk({ metric: "production.output_t", value: row.outputT, month: row.month, sourceDocIds: docIds["production"], sourceDoc: "Production-report-Jan-Oct-2026.xlsx" });
    mk({ metric: "production.reject_t", value: row.rejectT, month: row.month, sourceDocIds: docIds["production"], sourceDoc: "Production-report-Jan-Oct-2026.xlsx" });
  }

  for (const m of months) {
    const tr = ds.materials.rows[m];
    const matAmount = tr.fruitT * ds.materials.fruitPricePerT + tr.sugarT * ds.materials.sugarPricePerT;
    mk({ metric: "material.input_t", value: tr.fruitT + tr.sugarT, month: m, sourceDocIds: docIds["materials"], sourceDoc: "Raw-materials-purchases-2026.xlsx", amount: matAmount });
    mk({ metric: "packaging.input_t", value: ds.packaging.monthlyT[m], month: m, sourceDocIds: docIds["packaging"], sourceDoc: "Packaging-purchases-2026.xlsx", amount: ds.packaging.monthlyT[m] * ds.packaging.unitPricePerTon });
    const w = ds.waste.registerRows[m];
    mk({ metric: "waste.organic_t", value: w.organicT, month: m, sourceDocIds: docIds["waste-register"], sourceDoc: "Mavambo-waste-register-2026.xlsx" });
    mk({ metric: "waste.recyclable_t", value: w.recyclableT, month: m, sourceDocIds: docIds["waste-register"], sourceDoc: "Mavambo-waste-register-2026.xlsx" });
    mk({ metric: "waste.general_t", value: w.generalT, month: m, sourceDocIds: docIds["waste-register"], sourceDoc: "Mavambo-waste-register-2026.xlsx" });
    mk({ metric: "waste.sludge_t", value: w.sludgeT, month: m, sourceDocIds: docIds["waste-register"], sourceDoc: "Mavambo-waste-register-2026.xlsx" });
    mk({ metric: "waste.diverted_t", value: w.divertedT, month: m, sourceDocIds: docIds["offtake"], sourceDoc: "Organic-offtake-receipts-2026.pdf" });
    mk({
      metric: "waste.disposal_spend",
      value: w.generalT * ds.waste.tariffGeneral + w.sludgeT * ds.waste.tariffSludge,
      month: m,
      sourceDocIds: docIds["waste-invoice"],
      sourceDoc: "Mbare-WasteCo-invoice-Oct-2026.pdf",
      amount: w.generalT * ds.waste.tariffGeneral + w.sludgeT * ds.waste.tariffSludge,
    });
    mk({
      metric: "spend.procurement",
      value: matAmount + ds.packaging.monthlyT[m] * ds.packaging.unitPricePerTon,
      month: m,
      sourceDocIds: docIds["supplier-invoices"],
      sourceDoc: "Supplier-invoices-Aug-Sep-2026.pdf",
      amount: matAmount + ds.packaging.monthlyT[m] * ds.packaging.unitPricePerTon,
    });
  }
  /* CONFLICT SEED 3: Oct waste invoice reports 9.3 t more organics than register */
  mk({
    metric: "waste.organic_t",
    value: ds.waste.invoiceOct.organicT,
    month: "2026-10",
    sourceDocIds: docIds["waste-invoice"],
    sourceDoc: "Mbare-WasteCo-invoice-Oct-2026.pdf",
  });

  /* ================= expansion records (Scope 3 streams) ================= */
  const ex = ds.expansion;
  for (const m of months) {
    const b = ex.biomass.rows[m];
    mk({ metric: "fuel.firewood_t", value: b.t, month: m, sourceDocIds: docIds["biomass-ledger"], sourceDoc: "Rusape-Forestry-firewood-ledger-2026.pdf", amount: b.amount, notes: "Biogenic memo ledger (outside fossil Scope 1)" });
    const tr = ex.treatment.rows[m];
    mk({ metric: "waste.treated_landfill_t", value: tr.landfillT, month: m, sourceDocIds: docIds["waste-treatment"], sourceDoc: "Mbare-WasteCo-treatment-register-2026.csv" });
    mk({ metric: "waste.treated_compost_t", value: tr.compostT, month: m, sourceDocIds: docIds["waste-treatment"], sourceDoc: "Mbare-WasteCo-treatment-register-2026.csv" });
    mk({ metric: "waste.treated_recycled_t", value: tr.recycledT, month: m, sourceDocIds: docIds["waste-treatment"], sourceDoc: "Mbare-WasteCo-treatment-register-2026.csv" });
    mk({ metric: "waste.treated_wastewater_m3", value: tr.wastewaterM3, month: m, sourceDocIds: docIds["waste-treatment"], sourceDoc: "Mbare-WasteCo-treatment-register-2026.csv", notes: "Third-party effluent treatment (Cat 5)" });
    const fi = ex.freightIn.rows[m];
    mk({ metric: "freight.inbound_tkm", value: fi.t * fi.km, month: m, sourceDocIds: docIds["freight-in"], sourceDoc: "Supplier-freight-records-2026.csv", amount: fi.amount, notes: `${fi.origin} · ${fi.mode}` });
    const fo = ex.distribution.rows[m];
    mk({ metric: "freight.outbound_tkm", value: fo.t * fo.km, month: m, sourceDocIds: docIds["distribution"], sourceDoc: "Distribution-run-records-2026.csv", amount: fo.amount, notes: `${fo.destination} · ${fo.mode}` });
    const tv = ex.travel.rows[m];
    if (tv.airKm > 0) mk({ metric: "travel.air_km", value: tv.airKm, month: m, sourceDocIds: docIds["travel-register"], sourceDoc: "Business-travel-register-2026.xlsx", notes: tv.note });
    if (tv.roadKm > 0) mk({ metric: "travel.road_km", value: tv.roadKm, month: m, sourceDocIds: docIds["travel-register"], sourceDoc: "Business-travel-register-2026.xlsx" });
    if (tv.hotelNights > 0) mk({ metric: "travel.hotel_nights", value: tv.hotelNights, month: m, sourceDocIds: docIds["travel-register"], sourceDoc: "Business-travel-register-2026.xlsx" });
    const cm = ex.commuting.rows[m];
    mk({ metric: "commuting.employee_km", value: cm.passengerKm, month: m, sourceDocIds: docIds["commuting"], sourceDoc: "Commuting-survey-aggregated-2026.xlsx", evidence: "estimated", notes: `Aggregated survey (${cm.employees} employees, ${(cm.remoteShare * 100).toFixed(0)}% remote) — privacy-preserving` });
    const ls = ex.leased[0];
    mk({ metric: "leased.energy_kwh", value: ls.monthlyKwh, month: m, sourceDocIds: docIds["leased-register"], sourceDoc: "Leased-assets-usage-register-2026.xlsx", notes: `${ls.name} — sub-metered, outside company Scope 1/2 (Cat 8)` });
    const pr = ex.processing.rows[m];
    mk({ metric: "processing.customer_kwh", value: pr.kWh, month: m, sourceDocIds: docIds["processing"], sourceDoc: "SunDry-processing-usage-2026.csv", amount: pr.amount, notes: `${ex.processing.processor} — by-product drying (Cat 10)` });
  }
  for (const inv of ex.capexInvoices) {
    mk({ metric: "spend.equipment", value: inv.amount, month: inv.month, sourceDocIds: docIds["capex-invoices"], sourceDoc: "TransWest-capex-invoices-2026.pdf", amount: inv.amount, notes: `${inv.item} — capital goods (Cat 2, spend-based)` });
  }

  store.addCompany(company);
  store.addDocs(docs);
  store.addRecords(records);
  store.setDemoMode(true);
  store.setCurrentCompany(company.id);

  /* ================= People & responsibility layer (demo team) ================= */
  const team: TeamMember[] = [
    { id: "tm-1", companyId: company.id, name: "Chengetai Musiiwa", role: "sustainability-officer", dept: "ESG office", isDemo: true },
    { id: "tm-2", companyId: company.id, name: "Tariro Nyathi", role: "facility-owner", dept: "Operations", isDemo: true },
    { id: "tm-3", companyId: company.id, name: "Rusununguko Madzara", role: "carbon-accountant", dept: "ESG office", isDemo: true },
    { id: "tm-4", companyId: company.id, name: "Fadzai Mhaka", role: "procurement", dept: "Procurement", isDemo: true },
    { id: "tm-5", companyId: company.id, name: "Miriro Sibanda", role: "esg-controller", dept: "ESG office", isDemo: true },
    { id: "tm-6", companyId: company.id, name: "Tawanda Marowa", role: "circular-economy", dept: "Operations", isDemo: true },
  ];
  for (const m of team) store.addTeamMember(m);
  const respRows = defaultResponsibilities(company.id, team, { isFinancial: false, industry: "food" });
  respRows.forEach((r, i) => {
    store.upsertResponsibility({
      ...r,
      id: `resp-${i + 1}`,
      companyId: company.id,
      createdAt: Date.now(),
      status: i < 2 ? "in-progress" : "open",
    });
  });

  /* ================= Energy instrument (market-based Scope 2 story) ================= */
  const solar = ex.solarPpa;
  const instrument: EnergyInstrument = {
    id: "inst-solar-ppa-2026",
    companyId: company.id,
    kind: solar.kind,
    supplier: solar.supplier,
    kWhCovered: solar.kWhCovered,
    marketFactorKgPerKwh: solar.marketFactorKgPerKwh,
    year: solar.year,
    ownershipNote: solar.ownershipNote,
    evidenceDocIds: docIds["renewable-contract"] ?? [],
    verified: false, // retirement/ownership evidence deliberately NOT checked yet
    notes: solar.note,
    createdAt: Date.now(),
    isSynthetic: true,
  };
  store.addInstrument(instrument);

  /* ================= Scope 3 screening defaults (food) ================= */
  const screening: Scope3Screening[] = ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] as Scope3Category[]).map((cat) => {
    const d = defaultScreening(cat, "food");
    return {
      id: `${company.id}-c${cat}`,
      companyId: company.id,
      cat,
      applicable: d.applicable,
      relevance: d.relevance,
      status: d.applicable ? "awaiting-data" : "not-applicable",
      methodology: "—",
      justification: cat === 15 ? "Operating company — no investments in scope (see Portfolio workspace for financial profiles)." : undefined,
      reviewedAt: Date.now(),
      reviewedBy: "Chengetai Musiiwa (demo seed)",
    };
  });
  for (const s of screening) screeningStoreSet(s);

  /* ================= Company-confirmed factor override (from supplier declaration) ================= */
  const decl = ex.supplierDeclarations[0];
  store.addFactorOverride({
    metric: "material.input_t",
    valueKgPerUnit: decl.factorKgPerT,
    basis: `${decl.supplier} environmental declaration ${decl.year} — ${decl.material} (${decl.boundary}). Supersedes the illustrative agro-material screening factor.`,
    at: Date.now(),
  });

  /* ================= First preserved calculation run ================= */
  const run = runFromInventory(
    { company, records, instruments: [instrument], screening, financedT: 0, overrides: useStore.getState().factorOverrides.filter((o) => o.metric === "material.input_t") },
    computeInventory({ company, records, instruments: [instrument], screening, financedT: 0, overrides: useStore.getState().factorOverrides.filter((o) => o.metric === "material.input_t") }),
    "quick-demo seed",
    Date.now(),
    "run-demo-seed"
  );
  store.recordRun(run);

  store.addAudit({
    kind: "upload",
    message: `Quick demo prepared: ${docs.length} synthetic documents, ${records.length} pre-approved records (clearly labelled).`,
  });
}

/* local helper: screening upsert through the store action */
function screeningStoreSet(s: Scope3Screening) {
  useStore.getState().setScreening(s);
}

/* ============================================================================
 * sampleDemo(industryId) — starter sample for any industry
 * A compact, clearly-labelled synthetic subset (first 3 months of the period,
 * core evidence streams only + screening & a demo team) so every industry
 * lands on live intelligence without pretending to be a complete dataset.
 * ========================================================================== */
const DEMO_TEAM_POOL: Array<{ name: string; role: TeamMember["role"] }> = [
  { name: "Emily Banda", role: "sustainability-officer" },
  { name: "Joseph Kabwela", role: "facility-owner" },
  { name: "Naledi Phiri", role: "carbon-accountant" },
  { name: "Grace Mukweva", role: "procurement" },
  { name: "Samuel Dick", role: "esg-controller" },
  { name: "Alick Moyo", role: "circular-economy" },
];

interface SampleSeed {
  kwh: number; // monthly grid kWh
  diesel: number; // monthly litres
  water: number; // municipal m³ (0 = skip)
  output: number; // production t (0 = skip)
  material: number; // material input t (0 = skip)
  waste: number; // general waste t
  procurement: number; // monthly procurement spend
}
const SAMPLE_SEEDS: Record<string, SampleSeed> = {
  food: { kwh: 19780, diesel: 1857, water: 4020, output: 601, material: 957, waste: 27.4, procurement: 55_200 },
  manufacturing: { kwh: 41250, diesel: 1350, water: 5230, output: 382, material: 912, waste: 48.2, procurement: 41_800 },
  agriculture: { kwh: 9350, diesel: 5210, water: 1180, output: 614, material: 0, waste: 19.6, procurement: 23_500 },
  mining: { kwh: 186400, diesel: 9820, water: 8540, output: 5380, material: 640, waste: 214, procurement: 168_500 },
  logistics: { kwh: 12780, diesel: 21460, water: 462, output: 0, material: 0, waste: 4.3, procurement: 33_900 },
  hospitality: { kwh: 26840, diesel: 185, water: 7385, output: 0, material: 0, waste: 12.1, procurement: 47_200 },
  retail: { kwh: 64120, diesel: 382, water: 2620, output: 0, material: 0, waste: 31.8, procurement: 196_400 },
};

export async function sampleDemo(industryId: string) {
  const cfg = INDUSTRIES[industryId as keyof typeof INDUSTRIES];
  if (!cfg) return;
  const store = useStore.getState();
  await store.resetAll();

  const company = { ...cfg.syntheticCompany, id: uid(), createdAt: Date.now() };
  const factory = new RecordFactory(company);
  const seeds = SAMPLE_SEEDS[industryId] ?? SAMPLE_SEEDS.food;

  /* first three months of the company period — starter sample, labelled */
  const start = company.periodStart.slice(0, 7);
  const [sy, sm] = start.split("-").map(Number);
  const months: string[] = [];
  for (let k = 0; k < 3; k++) {
    const mm = ((sm - 1 + k) % 12) + 1;
    months.push(`${sy}-${String(mm).padStart(2, "0")}`);
  }

  const docs: CompanyDoc[] = [];
  const docIds: Record<string, string[]> = {};
  let n = 0;
  const mkDoc = (key: string, docType: (typeof cfg.requirements)[number]["docType"]): string[] => {
    const req = cfg.requirements.find((r) => r.docType === docType) ?? cfg.requirements[0];
    const id = `sd-${industryId}-${++n}`;
    docs.push({
      id,
      companyId: company.id,
      requirementId: `${industryId}.sample-${docType}`,
      requirementName: req?.name ?? "Starter sample evidence",
      docType,
      fileName: `${company.name.split(" ")[0]}-${docType.replace(".", "-")}-sample.csv`,
      mimeType: "text/csv",
      sizeBytes: 4_200 + n * 211,
      uploadedAt: Date.now() - (30 - n) * 60_000,
      status: "approved",
      pipelineStage: 10,
      isSynthetic: true,
      notes: "SYNTHETIC STARTER SAMPLE — a compact subset. Complete the evidence pack for full-period reporting.",
    });
    return (docIds[key] ??= []).concat([id]);
  };
  const hasProd = seeds.output > 0;
  const hasMat = seeds.material > 0;
  const hasWater = seeds.water > 0;

  docIds["elec"] = mkDoc("elec", "utility.electricity");
  docIds["fuel"] = mkDoc("fuel", "fuel.invoice");
  if (hasWater) docIds["water"] = mkDoc("water", "utility.water");
  if (hasProd) docIds["prod"] = mkDoc("prod", "production.report");
  if (hasMat) docIds["mat"] = mkDoc("mat", "invoice.supplier");
  docIds["waste"] = mkDoc("waste", "waste.invoice");
  docIds["treatment"] = mkDoc("treatment", "waste.treatment");

  const records: OperationalRecord[] = [];
  const mk = (a: Parameters<RecordFactory["make"]>[0]) => records.push(factory.make(a));
  const monthRatio: Record<string, number> = { [months[0]]: 1.0, [months[1]]: 0.93, [months[2]]: 1.08 };

  for (const m of months) {
    const mr = monthRatio[m];
    mk({ metric: "electricity.grid_kwh", value: Math.round(seeds.kwh * mr), month: m, sourceDocIds: docIds["elec"], sourceDoc: "Starter sample utility bill", amount: Math.round(seeds.kwh * mr * 0.17) });
    mk({ metric: "fuel.diesel_l", value: Math.round(seeds.diesel * mr), month: m, sourceDocIds: docIds["fuel"], sourceDoc: "Starter sample fuel invoice", amount: Math.round(seeds.diesel * mr * 1.94) });
    if (hasWater) mk({ metric: "water.municipal_m3", value: Math.round(seeds.water * mr), month: m, sourceDocIds: docIds["water"], sourceDoc: "Starter sample water bill", amount: Math.round(seeds.water * mr * 0.98) });
    if (hasProd) mk({ metric: "production.output_t", value: Math.round(seeds.output * mr * 10) / 10, month: m, sourceDocIds: docIds["prod"], sourceDoc: "Starter sample production report" });
    if (hasMat) mk({ metric: "material.input_t", value: Math.round(seeds.material * mr * 10) / 10, month: m, sourceDocIds: docIds["mat"], sourceDoc: "Starter sample supplier invoice", amount: Math.round(seeds.material * mr * 268) });
    mk({ metric: "waste.general_t", value: Math.round(seeds.waste * mr * 10) / 10, month: m, sourceDocIds: docIds["waste"], sourceDoc: "Starter sample waste invoice" });
    const genT = Math.round(seeds.waste * mr * 10) / 10;
    mk({ metric: "waste.treated_landfill_t", value: genT, month: m, sourceDocIds: docIds["treatment"], sourceDoc: "Starter sample contractor treatment register", notes: "Treatment-method record (Cat 5)" });
    mk({ metric: "spend.procurement", value: Math.round(seeds.procurement * mr), month: m, sourceDocIds: docIds["mat"], sourceDoc: "Starter sample supplier invoice", amount: Math.round(seeds.procurement * mr) });
  }

  store.addCompany(company);
  store.addDocs(docs);
  store.addRecords(records);
  store.setDemoMode(true);
  store.setCurrentCompany(company.id);

  /* demo team + responsibilities */
  const team: TeamMember[] = DEMO_TEAM_POOL.map((t, i) => ({
    id: `stm-${i + 1}`,
    companyId: company.id,
    name: t.name,
    role: t.role,
    isDemo: true,
  }));
  for (const m of team) store.addTeamMember(m);
  defaultResponsibilities(company.id, team, { isFinancial: false, industry: cfg.id }).forEach((r, i) => {
    store.upsertResponsibility({ ...r, id: `sresp-${i + 1}`, companyId: company.id, createdAt: Date.now(), status: i === 0 ? "in-progress" : "open" });
  });

  /* screening defaults per industry */
  for (const cat of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] as Scope3Category[]) {
    const d = defaultScreening(cat, cfg.id);
    store.setScreening({
      id: `${company.id}-c${cat}`,
      companyId: company.id,
      cat,
      applicable: d.applicable,
      relevance: d.relevance,
      status: d.applicable ? "awaiting-data" : "not-applicable",
      methodology: "—",
      reviewedAt: Date.now(),
      reviewedBy: "starter-sample seed",
    });
  }

  store.addAudit({
    kind: "upload",
    message: `Starter sample prepared for ${cfg.name}: ${docs.length} synthetic documents, ${records.length} pre-approved records; complete the pack for the full period.`,
  });
}
