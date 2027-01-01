/* ============================================================================
 * Loop Alpha — Scope 3 architecture (GHG Protocol Corporate Value Chain)
 * The 15 categories with upstream/downstream classification, what the
 * platform collects, and how relevance is screened per industry.
 * Downstream engine: lib/calc/ghg.ts
 * ========================================================================== */
import type { IndustryId, Scope3Category, Scope3DataStatus } from "./domain";

export interface Scope3CatDef {
  cat: Scope3Category;
  name: string;
  short: string;
  stream: "upstream" | "downstream";
  whatCounts: string;
  collects: string[]; // activity data the platform requests
  guard?: string; // deduplication note vs Scope 1/2
  industryRelevance: Partial<Record<IndustryId, "material" | "moderate" | "low">>;
}

export const SC3_CATS: Scope3CatDef[] = [
  {
    cat: 1,
    name: "Purchased goods & services",
    short: "Purchased goods & services",
    stream: "upstream",
    whatCounts: "Emissions from producing everything your company buys — raw materials, packaging, services and other inputs.",
    collects: ["Supplier invoices & procurement records", "Purchase orders & product quantities", "Material types & supplier locations", "Supplier environmental declarations", "Spend data when physical quantities are unavailable"],
    industryRelevance: { food: "material", manufacturing: "material", agriculture: "material", mining: "material", logistics: "moderate", hospitality: "material", retail: "material" },
  },
  {
    cat: 2,
    name: "Capital goods",
    short: "Capital goods",
    stream: "upstream",
    whatCounts: "Embodied carbon of long-life equipment, vehicles, machinery and construction you purchased this period.",
    collects: ["Equipment purchase invoices", "Machinery registers", "Construction & infrastructure records", "Capital expenditure records", "Supplier embodied-carbon declarations"],
    industryRelevance: { food: "moderate", manufacturing: "material", agriculture: "moderate", mining: "material", logistics: "material", hospitality: "moderate", retail: "moderate" },
  },
  {
    cat: 3,
    name: "Fuel- & energy-related activities",
    short: "Fuel & energy upstream",
    stream: "upstream",
    whatCounts: "Emissions in the supply chain of the fuels and electricity you buy — production, refining and transport of fuels, plus grid transmission losses.",
    collects: ["Purchased fuel quantities (already consented in Scope 1)", "Electricity purchased (already consented in Scope 2)", "Fuel types and grid region"],
    guard: "Never duplicates Scope 1 combustion or Scope 2 generation: only the upstream chain and T&D losses are counted here.",
    industryRelevance: { food: "material", manufacturing: "material", agriculture: "material", mining: "material", logistics: "material", hospitality: "moderate", retail: "moderate" },
  },
  {
    cat: 4,
    name: "Upstream transportation & distribution",
    short: "Inbound freight",
    stream: "upstream",
    whatCounts: "Transport of your incoming goods — supplier deliveries, inbound freight and warehousing you pay third parties for.",
    collects: ["Supplier delivery records", "Freight invoices", "Transport mode, vehicle type & distance", "Weight transported", "Warehousing"],
    industryRelevance: { food: "material", manufacturing: "material", agriculture: "moderate", mining: "material", logistics: "material", hospitality: "low", retail: "moderate" },
  },
  {
    cat: 5,
    name: "Waste generated in operations",
    short: "Waste in operations",
    stream: "upstream",
    whatCounts: "Third-party treatment and disposal of the waste your operations generate — landfill, composting, incineration, recycling and wastewater treatment.",
    collects: ["Waste type, weight or volume", "Hazardous classification", "Treatment method & disposal destination", "Contractor invoices", "Wastewater treatment records"],
    guard: "Waste GENERATED is distinguished from waste actually TREATED — no assumption that collected waste was recycled.",
    industryRelevance: { food: "material", manufacturing: "material", agriculture: "moderate", mining: "material", logistics: "low", hospitality: "material", retail: "moderate" },
  },
  {
    cat: 6,
    name: "Business travel",
    short: "Business travel",
    stream: "upstream",
    whatCounts: "Employee business travel in vehicles not owned by the company — air, rail, road and hotel stays.",
    collects: ["Air & rail trips", "Road travel", "Hotel nights", "Travel class & dates", "Expense claims"],
    industryRelevance: { food: "moderate", manufacturing: "moderate", agriculture: "low", mining: "moderate", logistics: "moderate", hospitality: "low", retail: "moderate" },
  },
  {
    cat: 7,
    name: "Employee commuting",
    short: "Employee commuting",
    stream: "upstream",
    whatCounts: "Journeys between home and the workplace in vehicles not owned by the company, including company-provided shuttles and remote-work effects.",
    collects: ["Commuting distances & modes (aggregated)", "Working days", "Carpooling & public transport", "Company-provided transport", "Remote-working assumptions"],
    guard: "Privacy-conscious by design: only aggregated passenger-km, never identifiable employee travel logs.",
    industryRelevance: { food: "moderate", manufacturing: "moderate", agriculture: "low", mining: "moderate", logistics: "low", hospitality: "moderate", retail: "moderate" },
  },
  {
    cat: 8,
    name: "Upstream leased assets",
    short: "Leased assets (upstream)",
    stream: "upstream",
    whatCounts: "Operation of assets you lease or rent FROM others where those emissions are not already in your Scope 1 or 2 — leased buildings, vehicles, equipment.",
    collects: ["Leased building energy", "Leased vehicle fuel", "Operating periods", "Lease agreements"],
    guard: "Only the share not already inside Scope 1/2 is counted — double counting is blocked by design.",
    industryRelevance: { food: "moderate", manufacturing: "moderate", agriculture: "low", mining: "moderate", logistics: "material", hospitality: "moderate", retail: "moderate" },
  },
  {
    cat: 9,
    name: "Downstream transportation & distribution",
    short: "Outbound distribution",
    stream: "downstream",
    whatCounts: "Transport and distribution of your sold products after they leave your operational control.",
    collects: ["Distribution contracts", "Third-party freight records", "Delivery distances, product weights", "Distribution centres"],
    industryRelevance: { food: "material", manufacturing: "material", agriculture: "moderate", mining: "material", logistics: "material", hospitality: "low", retail: "material" },
  },
  {
    cat: 10,
    name: "Processing of sold products",
    short: "Processing of sold products",
    stream: "downstream",
    whatCounts: "Energy and materials used by customers who physically process your (intermediate) products further.",
    collects: ["Customer processing energy", "Product quantities sold", "Processing methods", "Customer-specific information"],
    industryRelevance: { food: "moderate", manufacturing: "material", agriculture: "low", mining: "material", logistics: "low", hospitality: "low", retail: "low" },
  },
  {
    cat: 11,
    name: "Use of sold products",
    short: "Use of sold products",
    stream: "downstream",
    whatCounts: "Emissions while customers use what you sold — electricity or fuel the products consume over their lifetime, refrigerant leakage.",
    collects: ["Product energy consumption", "Operating lifetime & usage patterns", "Energy ratings", "Refrigerant leakage"],
    industryRelevance: { food: "moderate", manufacturing: "material", agriculture: "low", mining: "low", logistics: "low", hospitality: "low", retail: "material" },
  },
  {
    cat: 12,
    name: "End-of-life treatment of sold products",
    short: "End-of-life of sold products",
    stream: "downstream",
    whatCounts: "What happens to your products when customers discard them — landfill, incineration, recycling, reuse.",
    collects: ["Product & packaging composition", "Expected disposal methods", "Recycling/recovery rates", "Lifetime & EOL scenarios"],
    industryRelevance: { food: "moderate", manufacturing: "material", agriculture: "low", mining: "low", logistics: "low", hospitality: "low", retail: "material" },
  },
  {
    cat: 13,
    name: "Downstream leased assets",
    short: "Leased assets (downstream)",
    stream: "downstream",
    whatCounts: "Operation of assets your company OWNS and leases OUT to other parties.",
    collects: ["Tenant energy consumption", "Leased vehicles/equipment use", "Operating periods"],
    industryRelevance: { food: "low", manufacturing: "low", agriculture: "low", mining: "low", logistics: "moderate", hospitality: "moderate", retail: "moderate" },
  },
  {
    cat: 14,
    name: "Franchises",
    short: "Franchises",
    stream: "downstream",
    whatCounts: "Operation of franchise locations you own the brand of, where they are not consolidated into your Scope 1/2.",
    collects: ["Franchisee energy & fuel", "Water use", "Facility characteristics", "Network data"],
    industryRelevance: { food: "low", manufacturing: "low", agriculture: "low", mining: "low", logistics: "low", hospitality: "moderate", retail: "low" },
  },
  {
    cat: 15,
    name: "Investments",
    short: "Investments (financed emissions)",
    stream: "downstream",
    whatCounts: "Attribution of investee and financed emissions across your investment portfolio — equity, loans, project finance (PCAF-compatible).",
    collects: ["Investee company & type", "Outstanding investment & equity/debt exposure", "Investee Scope 1/2/3 emissions", "Attribution data & evidence"],
    industryRelevance: { food: "low", manufacturing: "low", agriculture: "low", mining: "low", logistics: "low", hospitality: "low", retail: "low" },
  },
];

export function sc3CatDef(cat: Scope3Category): Scope3CatDef | undefined {
  return SC3_CATS.find((c) => c.cat === cat);
}

export const SC3_STATUS_LABEL: Record<Scope3DataStatus, string> = {
  quantified: "Relevant & quantified",
  estimated: "Estimated",
  "awaiting-data": "Awaiting data",
  "not-applicable": "Not applicable",
  excluded: "Excluded (justified)",
  "not-assessed": "Not yet screened",
};

export const SC3_STATUS_TONE: Record<Scope3DataStatus, "lime" | "amber" | "coral" | "slate" | "turq" | "teal" | "outline"> = {
  quantified: "lime",
  estimated: "amber",
  "awaiting-data": "amber",
  "not-applicable": "slate",
  excluded: "teal",
  "not-assessed": "outline",
};

/* -------- screening defaults per industry (used as honest starting point) -------- */
export function defaultScreening(
  cat: Scope3Category,
  industry: IndustryId
): {
  applicable: boolean;
  relevance: "material" | "moderate" | "low" | "none";
} {
  const def = sc3CatDef(cat);
  const rel = (def?.industryRelevance[industry] ?? "low") as "material" | "moderate" | "low" | "none";
  /* Investments default to not-applicable for operating companies; the
   * financial-institution profile overrides this in the workspace. */
  if (cat === 15) return { applicable: false, relevance: "low" };
  return { applicable: rel !== "none", relevance: rel };
}

export const SC1_GROUP_LABEL: Record<string, string> = {
  stationary: "Stationary combustion",
  mobile: "Mobile combustion",
  process: "Process emissions",
  fugitive: "Fugitive emissions",
  refrigerant: "Refrigerants",
  "fire-suppression": "Fire suppression",
  biomass: "Biomass / biofuel (biogenic)",
};
