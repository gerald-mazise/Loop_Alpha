/* ============================================================================
 * Loop Alpha — Evidence & audit layer
 *
 * The claim of this prototype is "every number traces back to evidence".
 * This module indexes that chain: which documents support which activity,
 * what method extracted the values, how they were reviewed, which factors
 * and versions produced results, and what the audit log recorded.
 * ========================================================================== */
import type {
  AuditEvent,
  CalculationRun,
  Company,
  CompanyDoc,
  EnergyInstrument,
  OperationalRecord,
  Scope3Screening,
} from "@/lib/domain";
import type { FactorOverride } from "./factors";
import { METRICS } from "@/lib/metrics";
import { assessRecordDQ, buildRecordTrace, type TraceStep } from "./ghg";

export interface EvidenceRow {
  metric: string;
  label: string;
  module: string;
  recordCount: number;
  months: string[];
  docIds: string[];
  docLabels: string[];
  methods: string[]; // extraction/entry methods seen
  evidence: Array<OperationalRecord["evidence"]>;
  dqAvg: number | null;
  dqLabel: string | null;
}

export function buildEvidenceIndex(
  company: Company,
  records: OperationalRecord[],
  docs: CompanyDoc[]
): EvidenceRow[] {
  const byMetric = new Map<string, OperationalRecord[]>();
  for (const r of records) {
    if (r.companyId !== company.id) continue;
    (byMetric.get(r.metric) ?? byMetric.set(r.metric, []).get(r.metric)!).push(r);
  }
  const rows: EvidenceRow[] = [];
  for (const [metric, recs] of byMetric) {
    const def = METRICS[metric];
    const docIds = new Set<string>();
    const methods = new Set<string>();
    for (const r of recs) {
      for (const id of r.sourceDocIds) docIds.add(id);
      const doc = docs.find((d) => d.id === r.sourceDocIds[0]);
      if (doc?.extraction) methods.add(doc.extraction.method);
      else methods.add(r.evidence);
    }
    let sum = 0;
    for (const r of recs) sum += assessRecordDQ(r, company).avg;
    const dqAvg = recs.length ? Math.round((sum / recs.length) * 100) / 100 : null;
    rows.push({
      metric,
      label: def?.label ?? metric,
      module: def?.module ?? "—",
      recordCount: recs.length,
      months: Array.from(new Set(recs.map((r) => r.month))).sort(),
      docIds: Array.from(docIds),
      docLabels: Array.from(docIds).map((id) => docs.find((d) => d.id === id)?.fileName ?? id),
      methods: Array.from(methods),
      evidence: Array.from(new Set(recs.map((r) => r.evidence))),
      dqAvg,
      dqLabel: dqAvg === null ? null : dqAvg <= 2 ? "Good" : dqAvg <= 3 ? "Moderate" : "Needs data",
    });
  }
  return rows.sort((a, b) => a.module.localeCompare(b.module) || a.label.localeCompare(b.label));
}

export interface AuditFeedRow {
  at: number;
  kind: AuditEvent["kind"];
  message: string;
  after?: string;
  docId?: string;
  recordId?: string;
}

export function auditFeed(events: AuditEvent[], limit = 120): AuditFeedRow[] {
  return events.slice(0, limit).map((e) => ({
    at: e.at,
    kind: e.kind,
    message: e.message,
    after: e.after,
    docId: e.docId,
    recordId: e.recordId,
  }));
}

export interface EvidenceStats {
  docs: number;
  syntheticDocs: number;
  records: number;
  approvedRecords: number;
  instruments: number;
  openInstruments: number;
  runs: number;
  overrideCount: number;
  screeningDocs: number;
}

export function evidenceStats(
  docs: CompanyDoc[],
  records: OperationalRecord[],
  instruments: EnergyInstrument[],
  runs: CalculationRun[],
  overrides: FactorOverride[],
  screening: Scope3Screening[]
): EvidenceStats {
  return {
    docs: docs.length,
    syntheticDocs: docs.filter((d) => d.isSynthetic).length,
    records: records.length,
    approvedRecords: records.filter((r) => r.status === "approved").length,
    instruments: instruments.length,
    openInstruments: instruments.filter((i) => !i.verified).length,
    runs: runs.length,
    overrideCount: overrides.length,
    screeningDocs: screening.length,
  };
}

export function traceFor(
  r: OperationalRecord,
  docs: CompanyDoc[],
  company: Company,
  overrides?: FactorOverride[]
): TraceStep[] {
  return buildRecordTrace(r, docs, company, overrides);
}
