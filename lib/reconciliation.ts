/* ============================================================================
 * Loop Alpha — Reconciliation engine
 * Derives cross-document checks from approved records (grouped by the doc
 * type of each record's source document), applies stored human resolutions,
 * and exposes duplicate-document checks from content hashes.
 * Pure module — UI calls buildReconciliation(...).
 * ========================================================================== */
import type { CompanyDoc, DocType, OperationalRecord, ReconciliationCheck } from "@/lib/domain";
import type { ReconResolution } from "@/lib/store";

/** Commercial/utility docs win over internal registers when both exist. */
const SRC_PRIORITY: Partial<Record<DocType, number>> = {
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

function docTypeOf(record: OperationalRecord, docsById: Map<string, CompanyDoc>): DocType | undefined {
  for (const id of record.sourceDocIds) {
    const d = docsById.get(id);
    if (d) return d.docType;
  }
  return undefined;
}

function pctDelta(a: number, b: number): number | undefined {
  const base = Math.max(Math.abs(a), Math.abs(b));
  if (base < 1e-9) return undefined;
  return Math.abs(a - b) / base;
}

export interface ReconState {
  docs: CompanyDoc[];
  records: OperationalRecord[];
  reconResolutions: ReconResolution[];
}

export function buildReconciliation(companyId: string, state: ReconState): ReconciliationCheck[] {
  const { docs, records, reconResolutions } = state;
  const docsById = new Map(docs.map((d) => [d.id, d]));
  const resolutionBy = new Map(reconResolutions.map((r) => [r.checkId, r]));

  const checks: ReconciliationCheck[] = [];
  const now = Date.now();

  /* eligible records: approved + the sources a resolution may have superseded */
  const candidates = records.filter(
    (r) => r.companyId === companyId && (r.status === "approved" || r.status === "superseded")
  );

  type Side = { value: string; docIds: string[]; source: string };
  const groups: Record<string, Partial<Record<DocType, Side>>> = {};
  const monthGroups: Record<
    string,
    Partial<Record<DocType, Array<{ value: number; docIds: string[]; source: string }>>>
  > = {};

  const enrol = (
    key: string,
    docType: DocType,
    num: number,
    docIds: string[]
  ) => {
    (monthGroups[key] ??= {})[docType] ??= [];
    monthGroups[key]![docType]!.push({
      value: num,
      docIds,
      source: docType,
    });
  };

  for (const r of candidates) {
    const dt = docTypeOf(r, docsById);
    if (!dt) continue;
    /* NOTE: superseded records also enrol so a RESOLVED check keeps both
     * sides visible in the ledger; dashboards never count superseded
     * values because intel filters on approved records only. */
    switch (dt) {
      case "utility.electricity":
      case "register.energy":
        if (r.metric === "electricity.grid_kwh")
          enrol(`${r.month}:kwh`, dt, r.value, r.sourceDocIds);
        break;
      case "fuel.invoice":
        if (r.metric === "fuel.diesel_l") enrol(`${r.month}:diesel`, dt, r.value, r.sourceDocIds);
        break;
      case "register.fuel":
        if (r.metric === "fuel.diesel_l") enrol(`${r.month}:diesel`, dt, r.value, r.sourceDocIds);
        break;
      case "waste.invoice":
      case "waste.register":
        if (r.metric === "waste.organic_t" || r.metric === "waste.general_t" || r.metric === "waste.sludge_t")
          enrol(`${r.month}:${r.metric}`, dt, r.value, r.sourceDocIds);
        break;
      default:
        break;
    }
  }

  /* ---- pairwise comparisons ---- */
  const PAIRS: Array<{ a: DocType; b: DocType; kind: ReconciliationCheck["kind"] }> = [
    { a: "utility.electricity", b: "register.energy", kind: "bills-vs-log" },
    { a: "fuel.invoice", b: "register.fuel", kind: "invoices-vs-log" },
    { a: "waste.invoice", b: "waste.register", kind: "waste-invoice-vs-register" },
  ];

  for (const [key, sides] of Object.entries(monthGroups)) {
    const [month, metricPart] = key.split(":");
    for (const pair of PAIRS) {
      const a = sides[pair.a];
      const b = sides[pair.b];
      if (!a || !b) continue;
      const sumA = a.reduce((s, x) => s + x.value, 0);
      const sumB = b.reduce((s, x) => s + x.value, 0);
      const d = pctDelta(sumA, sumB);
      const metricLabel =
        metricPart === "kwh" ? "grid electricity (kWh)" : metricPart === "diesel" ? "diesel (L)" : metricPart.replace("waste.", "").replace("_t", "") + " (t)";
      const checkId = `${pair.kind}:${month}:${metricPart}`;
      const res = resolutionBy.get(checkId);
      const leftSrc = pair.a.replace(".", " ");
      const rightSrc = pair.b.replace(".", " ");
      const match = d === undefined || d < 0.02;
      const severity: ReconciliationCheck["severity"] =
        !match && d > 0.15 ? "critical" : !match ? "warning" : "info";
      const docIdsA = Array.from(new Set(a.flatMap((x) => x.docIds)));
      const docIdsB = Array.from(new Set(b.flatMap((x) => x.docIds)));

      checks.push({
        id: checkId,
        companyId,
        kind: pair.kind,
        title: `${cap(labelForKind(pair.kind))} — ${monthLabel(month)}`,
        description: `Two independent sources report ${metricLabel} for ${monthLabel(month)}. Loop Alpha checks they agree before feeding dashboards.`,
        leftSource: cap(leftSrc),
        rightSource: cap(rightSrc),
        leftValue: fmt(sumA, metricPart),
        rightValue: fmt(sumB, metricPart),
        month,
        deltaPct: d,
        status: res
          ? "resolved"
          : match
          ? "match"
          : "mismatch",
        severity: res ? "info" : severity,
        leftDocIds: docIdsA,
        rightDocIds: docIdsB,
        explanation: makeExplanation(d ?? 0, match, leftSrc, rightSrc),
        resolvedAt: res?.at,
        resolutionChoice: res?.choice,
        resolutionNote: res?.note,
      });
    }
  }

  /* ---- duplicates from content hashes ---- */
  const hashGroups = new Map<string, CompanyDoc[]>();
  for (const d of docs) {
    if (d.companyId !== companyId || !d.contentHash) continue;
    const arr = hashGroups.get(d.contentHash) ?? [];
    arr.push(d);
    hashGroups.set(d.contentHash, arr);
  }
  const seenDup = new Set<string>();
  for (const group of hashGroups.values()) {
    if (group.length < 2) continue;
    const dupId = `duplicate:${group[0].contentHash}`;
    if (seenDup.has(dupId)) continue;
    seenDup.add(dupId);
    const res = resolutionBy.get(dupId);
    checks.unshift({
      id: dupId,
      companyId,
      kind: "duplicate",
      title: `Duplicate documents detected (${group.length} files, identical content)`,
      description:
        "The same file content was uploaded more than once. Keeping duplicates double-counts figures — keep one and remove the rest.",
      leftSource: group[0].fileName,
      rightSource: group[1].fileName,
      leftValue: String(group[0].sizeBytes),
      rightValue: String(group[1].sizeBytes),
      status: res ? "resolved" : "duplicate",
      severity: res ? "info" : "warning",
      leftDocIds: group.map((g) => g.id),
      rightDocIds: [],
      explanation:
        "Identical content (same hash). Delete the extra copies right here — the earliest upload is kept, its figures stay live, and the check clears automatically once only one copy remains.",
      resolvedAt: res?.at,
      resolutionChoice: res?.choice,
      resolutionNote: res?.note,
    });
  }

  return checks;
}

function severityRank(s: ReconciliationCheck["severity"]): number {
  return s === "critical" ? 3 : s === "warning" ? 2 : 1;
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function fmt(n: number, metricPart: string): string {
  const digits = metricPart === "kwh" || metricPart === "diesel" ? 0 : 1;
  return `${n.toLocaleString("en-US", { maximumFractionDigits: digits })} ${metricPart === "kwh" ? "kWh" : metricPart === "diesel" ? "L" : "t"}`;
}

function labelForKind(kind: ReconciliationCheck["kind"]): string {
  switch (kind) {
    case "bills-vs-log":
      return "electricity bills vs internal register";
    case "invoices-vs-log":
      return "fuel invoices vs fuel log";
    case "waste-invoice-vs-register":
      return "waste invoice vs waste register";
    default:
      return kind.replace(/-/g, " ");
  }
}

function makeExplanation(d: number, match: boolean, leftSrc: string, rightSrc: string): string {
  if (match)
    return `Values agree within 2% (${(d * 100).toFixed(1)}% apart). ${cap(leftSrc)} and ${rightSrc} corroborate each other — high confidence data.`;
  const pct = (d * 100).toFixed(1);
  return `The two sources differ by ${pct}%. Common causes: metering gaps, a missed bill, a delivery not yet invoiced, or a weighbridge/reading error. Investigate both documents, then choose the defensible source so dashboards count each unit once.`;
}

function monthLabel(mm: string): string {
  const [y, m] = mm.split("-").map(Number);
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${names[(m ?? 1) - 1] ?? "?"} ${y}`;
}
