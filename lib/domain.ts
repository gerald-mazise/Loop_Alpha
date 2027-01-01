/* ============================================================================
 * Loop Alpha — Central domain model
 * Single source of truth for entities flowing between documents, approvals,
 * calculations, opportunities and reports.
 * ========================================================================== */

export type IndustryId =
  | "food"
  | "manufacturing"
  | "agriculture"
  | "mining"
  | "logistics"
  | "hospitality"
  | "retail";

/* ------------------------------ Company ------------------------------ */
export interface Facility {
  id: string;
  name: string;
  kind: string;
  areaSqm?: number;
  notes?: string;
}

export interface Company {
  id: string;
  name: string;
  industryId: IndustryId;
  country: string;
  city: string;
  description: string;
  employees: number;
  facilities: Facility[];
  products: string[];
  operatingScale: string;
  periodStart: string; // ISO yyyy-mm-dd
  periodEnd: string;
  energySources: string[];
  waterSources: string[];
  rawMaterials: string[];
  wasteStreams: string[];
  currency: string;
  currencySymbol: string;
  createdAt: number;
  isSynthetic: boolean;
  /* Market context drives the compliance module */
  market: "Zimbabwe" | "Kenya" | "South Africa" | "Nigeria" | "India" | "European Union" | "Other";
  /* Regulatory applicability inputs (optional: defaulted for older companies) */
  isListed?: boolean;
  isFinancial?: boolean;
  /** Export markets, e.g. ["EU","UK"] — drives buyer-driven requirements (CBAM/EUDR). */
  exportsTo?: string[];
}

/* ------------------------------ Documents ------------------------------ */
export type DocStage = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export interface DocRequirement {
  id: string;
  stage: DocStage;
  name: string;
  short: string;
  why: string;
  expectedFields: string[];
  supports: string[];
  docType: DocType;
  mandatory: "required" | "recommended" | "optional";
  expectedCount?: number; // e.g. monthly bills
  formats: ("PDF" | "XLSX" | "XLS" | "CSV" | "DOCX" | "TXT" | "IMG")[];
}

export type DocType =
  | "utility.electricity"
  | "utility.water"
  | "fuel.invoice"
  | "fuel.generating"
  | "fuel.biomass-purchase"
  | "register.biomass"
  | "evidence.renewable-contract"
  | "evidence.energy-certificate"
  | "invoice.freight"
  | "invoice.distribution"
  | "invoice.processing"
  | "register.travel"
  | "register.commuting"
  | "register.leased"
  | "register.franchise"
  | "register.investments"
  | "evidence.supplier-declaration"
  | "register.energy"
  | "register.water"
  | "register.fuel"
  | "production.report"
  | "materials.purchase"
  | "packaging.purchase"
  | "register.materials"
  | "waste.invoice"
  | "waste.register"
  | "waste.receipt"
  | "waste.treatment"
  | "invoice.supplier"
  | "register.equipment"
  | "finance.energy"
  | "evidence.certificate"
  | "evidence.policy"
  | "evidence.licence"
  | "other";

export type DocStatus =
  | "placeholder" // not uploaded
  | "inbox" // uploaded, unprocessed
  | "processing"
  | "extracted" // needs review
  | "manual-entry" // needs manual field entry
  | "approved"
  | "error";

export interface ExtractedField {
  value?: string | number;
  display?: string;
  unit?: string;
  confidence: number; // 0..1
  flag?: "missing" | "unusual" | "uncertain" | "conflict";
  note?: string;
}

export interface ExtractedRow {
  month?: string; // yyyy-mm or month name
  fields: Record<string, string | number | undefined>;
}

export interface RawExtraction {
  docType: DocType;
  method: string; // e.g. "pdf-text", "xlsx-cells", "csv-parse", "docx-text", "manual-entry"
  pages?: number;
  confidence: number;
  fields: Record<string, ExtractedField>;
  rows: ExtractedRow[];
  period?: { start: string; end: string };
  warnings: string[];
  charCount?: number;
}

export interface CompanyDoc {
  id: string;
  companyId: string;
  requirementId: string;
  requirementName: string;
  docType: DocType;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  fileId?: string; // Dexie blob ref
  uploadedAt: number;
  status: DocStatus;
  pipelineStage: number; // 0..10 for the processing pipeline UI
  extraction?: RawExtraction;
  error?: string;
  isSynthetic?: boolean; // part of quick-demo preloaded pack
  notes?: string;
  contentHash?: string;
}

/** Fields captured from a review screen after human editing/approval. */
export interface ReviewEntry {
  docId: string;
  fields: Record<string, ExtractedField>;
  rows: ExtractedRow[];
  editedAt: number;
}

/* ------------------------- Operational records ------------------------- */
/**
 * Every approved extraction becomes one or more OperationalRecords.
 * One record = one metric, one month, one facility, one value.
 */
export type MetricModule =
  | "energy"
  | "carbon"
  | "water"
  | "materials"
  | "waste"
  | "supply"
  | "governance"
  | "finance";

export interface MetricDef {
  key: string;
  label: string;
  shortLabel: string;
  unit: string;
  module: MetricModule;
  scope?: 1 | 2 | 3; // for carbon mapping
  /** Scope 3 category this metric feeds (guards against double counting). */
  ghgCat?: Scope3Category;
  /** Default Scope 1 combustion group for scope:1 metrics. */
  scope1Group?: Scope1Group;
  biogenic?: boolean; // biogenic CO2 (reported outside fossil Scope 1)
  spendCarried?: boolean; // records may carry monetary amount alongside qty
  intensityUnit?: string; // e.g. "kWh/tonne"
  goodDirection?: "down" | "up"; // whether lower is better
}

export type RecordStatus = "approved" | "rejected" | "superseded";

export interface OperationalRecord {
  id: string;
  companyId: string;
  metric: string; // MetricDef.key
  value: number;
  amount?: number; // currency amount when spendCarried
  currency?: string;
  month: string; // yyyy-mm
  facilityId?: string;
  sourceDocIds: string[];
  sourceDocName?: string;
  evidence: "measured" | "extracted" | "estimated";

  /** GHG accounting classification — defaults derive from the metric registry
   *  (METRICS[metric].scope / ghgCat / scope1Group); these override them. */
  ghg?: {
    /** Explicit combustion grouping for Scope 1 fuels where the metric is
     *  ambiguous (e.g. diesel: generator = stationary, fleet = mobile). */
    group?: Scope1Group;
    /** Move a scope:1 metric to the separate biogenic ledger. */
    biogenic?: boolean;
    /** Explicit Scope 3 category override. */
    cat?: Scope3Category;
    /** Method label e.g. "activity-data" | "spend-based" | "supplier-specific". */
    methodology?: string;
    /** True when this asset's emissions are already counted in Scope 1/2. */
    excludedDoubleCount?: boolean;
  };

  /** Set when a reconciliation resolution superseded this record (losing source). */
  supersededByCheckId?: string;
  status: RecordStatus;
  createdAt: number;
  approvedAt?: number;
  notes?: string;
  isSynthetic?: boolean;
}

/* ============================================================================
 * GHG inventory architecture (GHG Protocol Corporate + Scope 3 Standard)
 * ========================================================================== */

export type Scope1Group =
  | "stationary"
  | "mobile"
  | "process"
  | "fugitive"
  | "refrigerant"
  | "fire-suppression"
  | "biomass";

export type Scope3Category = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15;

export type Scope3DataStatus =
  | "quantified" // relevant and quantified from evidence
  | "estimated" // quantified by an estimation method
  | "awaiting-data" // relevant but data outstanding
  | "not-applicable" // with justification
  | "excluded" // with documented rationale
  | "not-assessed"; // screening not yet done

/** The screening/management view of one of the 15 Scope 3 categories. */
export interface Scope3Screening {
  id: string; // `${companyId}-c${n}`
  companyId: string;
  cat: Scope3Category;
  applicable: boolean;
  relevance: "material" | "moderate" | "low" | "none";
  status: Scope3DataStatus;
  methodology?: string;
  exclusionsNote?: string;
  justification?: string;
  reviewedAt?: number;
  reviewedBy?: string;
}

/**
 * Qualifying contractual instrument behind a market-based Scope 2 claim
 * (EAC/REC/PPA/green tariff/supplier-specific factor). Only instruments whose
 * retirement evidence has been checked may lower the market-based figure.
 */
export interface EnergyInstrument {
  id: string;
  companyId: string;
  kind: "EAC" | "REC" | "I-REC" | "PPA" | "Green tariff" | "Supplier-specific factor";
  supplier?: string;
  kWhCovered: number;
  marketFactorKgPerKwh: number; // 0 for retired attribute-only claims
  year: string;
  ownershipNote: string;
  evidenceDocIds: string[];
  /** Retirement/ownership evidence seen? until then it cannot support a claim. */
  verified: boolean;
  notes?: string;
  createdAt: number;
  isSynthetic?: boolean;
}

/** A preserved run of the inventory calculation (inputs + factor versions + output). */
export interface CalculationRun {
  id: string;
  companyId: string;
  at: number;
  trigger: string; // "auto-refresh" | "manual snapshot"
  inputDigest: string; // hash of inputs so re-runs are not duplicated silently
  scope1Fossil: number;
  scope1Biogenic: number;
  scope2Location: number;
  scope2Market: number;
  eacCoveredKwh: number;
  scope3ByCat: Record<number, number>;
  total: number;
  factorKeysUsed: string[];
  recordCount: number;
  notes: string[];
}

/* ============================================================================
 * People & responsibilities (professional sustainability roles)
 * ========================================================================== */

export type RoleId =
  | "sustainability-officer"
  | "carbon-accountant"
  | "esg-controller"
  | "circular-economy"
  | "procurement"
  | "compliance-officer"
  | "finance-analyst"
  | "auditor"
  | "facility-owner";

export interface TeamMember {
  id: string;
  companyId: string;
  name: string;
  role: RoleId;
  dept?: string;
  isDemo?: boolean;
}

export interface ResponsibilityRow {
  id: string;
  companyId: string;
  task: string;
  ownerMemberId?: string; // responsible
  supportDept?: string;
  reviewerMemberId?: string;
  approverMemberId?: string; // approval authority
  due?: string; // yyyy-mm-dd
  status: "open" | "in-progress" | "done";
  href?: string; // where the work happens
  createdAt: number;
}

export interface TaskItem {
  id: string;
  companyId: string;
  kind:
    | "review" // document review / approval
    | "reconcile" // cross-document conflicts
    | "missing-data" // mandatory evidence missing
    | "factor-gap" // no emission factor for a metric in use
    | "dq-low" // low data quality share
    | "regulatory" // regulatory deadline / gap
    | "insight" // insight → action
    | "scope3-gap" // category awaiting data
    | "supplier-request" // evidence request to a supplier
    | "investee-request"; // evidence request to a portfolio company
  title: string;
  detail: string;
  href: string; // deep link where the task is done
  severity: 1 | 2 | 3; // 1 = highest
  suggestedRole?: RoleId;
  ownerMemberId?: string; // assigned
  due?: string;
  done?: boolean;
  createdAt: number;
  sourceRef?: string; // tool-generated reference e.g. "insight:ELEC-SPIKE"
}

/* ============================================================================
 * Institutional: investments, portfolios & financed emissions (PCAF-compatible)
 * ========================================================================== */

export type InvestmentType =
  | "equity"
  | "business-loan"
  | "project-finance"
  | "trade-finance"
  | "green-bond"
  | "sovereign-debt"
  | "other";

export interface Investee {
  id: string;
  portfolioId: string;
  name: string;
  country?: string;
  industry?: string;
  type: InvestmentType;
  outstanding: number; // investment value outstanding in portfolio currency
  /** For equity/business loans: total investee equity & debt (attribution base). */
  investeeEquityTotal?: number;
  investeeDebtTotal?: number;
  /** Optional shorthand attribution share (used only when totals unavailable). */
  equitySharePct?: number;
  /** Investee emissions (tCO2e). Missing nulls = not reported yet. */
  investeeS1?: number | null;
  investeeS2?: number | null;
  investeeS3?: number | null;
  /** Estimation for outstanding investees: turnover + peer intensity (tCO2e per $m). */
  turnover?: number;
  peerIntensity?: number;
  dqScore?: 1 | 2 | 3 | 4 | 5; // PCAF-style data-quality (1 best)
  evidenceDocIds: string[];
  period?: string;
  notes?: string;
  isSynthetic?: boolean;
}

export interface Portfolio {
  id: string;
  companyId: string;
  name: string;
  createdAt: number;
  notes?: string;
  isSynthetic?: boolean;
}

export interface AuditEvent {
  id: string;
  at: number;
  docId?: string;
  recordId?: string;
  kind:
    | "upload"
    | "extract"
    | "edit"
    | "approve"
    | "reject"
    | "correct"
    | "supersede"
    | "reconcile"
    | "reset"
    | "assign"
    | "task"
    | "task-done"
    | "screen"
    | "instrument"
    | "calc-run"
    | "portfolio";
  message: string;
  before?: string;
  after?: string;
}

/* ------------------------------ Reconciliation ------------------------------ */
export type ReconPairKind =
  | "bills-vs-log"
  | "invoices-vs-log"
  | "production-vs-materials"
  | "waste-invoice-vs-register"
  | "materials-vs-production"
  | "equipment-vs-invoices"
  | "duplicate";

export interface ReconciliationCheck {
  id: string;
  companyId: string;
  kind: ReconPairKind;
  title: string;
  description: string;
  leftSource: string;
  rightSource: string;
  leftValue: string;
  rightValue: string;
  month?: string;
  deltaPct?: number;
  status: "match" | "mismatch" | "unmatched-left" | "unmatched-right" | "duplicate" | "resolved" | "info";
  severity: "info" | "warning" | "critical";
  leftDocIds: string[];
  rightDocIds: string[];
  explanation: string;
  resolvedAt?: number;
  resolutionChoice?: "left" | "right" | "note";
  resolutionNote?: string;
}

/* ------------------------------ Opportunities ------------------------------ */
export interface Opportunity {
  id: string;
  companyId: string;
  key: string; // catalogue id
  title: string;
  category: "energy" | "water" | "waste" | "materials" | "logistics" | "process";
  problem: string;
  intervention: string;
  evidenceDocIds: string[];
  evidenceNotes: string[];
  basedOn: string[]; // record metric keys used
  capex: number;
  annualOpexChange: number; // + means extra cost
  annualSaving: number;
  extraRevenue?: number;
  co2AvoidedT?: number;
  paybackYears: number;
  complexity: "low" | "medium" | "high";
  missingInfo: string[];
  nextSteps: string[];
  createdAt: number;
  isEstimate: true;
  projectId?: string; // set when converted
}

export interface Project {
  id: string;
  companyId: string;
  opportunityId?: string;
  title: string;
  category: string;
  status: "proposed" | "in-planning" | "approved" | "in-progress" | "done";
  capex: number;
  annualSaving: number;
  co2AvoidedT?: number;
  paybackYears?: number;
  createdAt: number;
  targetStart?: string;
  notes?: string;
}

/* ------------------------------ Misc ------------------------------ */
export interface IndustryConfig {
  id: IndustryId;
  name: string;
  tagline: string;
  typicalOperations: string;
  icon: string; // lucide icon name key
  syntheticCompany: Omit<Company, "id" | "createdAt">;
  requirements: DocRequirement[];
  intensityDenominator?: string; // metric key used for intensity
  accent?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "officer";
  text: string;
  sources?: string[];
  at: number;
}
