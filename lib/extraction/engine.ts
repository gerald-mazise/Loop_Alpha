/* ============================================================================
 * Loop Alpha — Extraction orchestrator
 * classify → parse → map → validate (duplicates, conflicts) → RawExtraction
 * Runs client-side on the actual uploaded file contents.
 * ========================================================================== */
import type { CompanyDoc, DocType, RawExtraction } from "@/lib/domain";
import { parseAnyFile } from "./parse";
import { mapExtraction } from "./fieldmaps";
import { useStore } from "@/lib/store";

export function classify(doc: CompanyDoc): DocType {
  return doc.docType;
}

export async function runExtraction(doc: CompanyDoc, file: File | null): Promise<RawExtraction> {
  const store = useStore.getState();
  const docType = classify(doc);
  const company = store.companies.find((c) => c.id === doc.companyId);
  const periodEnd = company?.periodEnd ?? "2026-12-31";
  const py = Number(periodEnd.slice(0, 4)) || 2026;

  const parsedMaybe = await parseAnyFile(
    file ??
      new File([new Blob([], { type: doc.mimeType || "application/octet-stream" })], doc.fileName || "document.pdf", {
        type: doc.mimeType || "application/pdf",
      })
  );
  const extraction = mapExtraction({
    docType,
    parsed: parsedMaybe,
    periodYear: py,
    fileName: doc.fileName,
  });

  /* duplicate detection by content hash */
  const siblings = store.docs.filter((d) => d.companyId === doc.companyId && d.id !== doc.id);
  if (!doc.isSynthetic) {
    for (const s of siblings) {
      const docHash = (s as CompanyDoc & { contentHash?: string }).contentHash;
      if (docHash && parsedMaybe.hash && docHash === parsedMaybe.hash) {
        extraction.warnings.push(`Possible duplicate of "${s.fileName}" (identical content).`);
        extraction.fields._duplicate = { value: s.id, confidence: 0.99, flag: "conflict", note: "Duplicate detected" };
        break;
      }
    }
  }

  /* cross-doc period sanity */
  if (extraction.period) {
    const ps = company?.periodStart ?? "";
    const pe = periodEnd;
    const es = extraction.period.start.slice(0, 7);
    if ((ps && es < ps.slice(0, 7)) || (pe && es > pe.slice(0, 7))) {
      extraction.warnings.push("Reporting period falls outside the company reporting window — confirm before approval.");
      const pf = extraction.fields.period;
      if (pf) pf.flag = "unusual";
    }
  }

  return extraction;
}

/** Run the visible pipeline with the real extraction embedded. */
export async function processDocumentPipeline(docId: string, file: File | null) {
  const store = useStore.getState();
  const doc = store.docs.find((d) => d.id === docId);
  if (!doc) return;

  store.updateDoc(docId, { status: "processing", pipelineStage: 0, error: undefined });

  const stage = (n: number, ms: number) =>
    new Promise<void>((res) => setTimeout(() => {
      useStore.getState().updateDoc(docId, { pipelineStage: n });
      res();
    }, ms));

  const stages: Array<[number, number]> = [
    [1, 320], // Document received
    [2, 420], // Classification
    [3, 350], // Text/table extraction
    [4, 480], // Entity & field recognition
    [5, 300], // Unit normalisation
    [6, 420], // Data validation
    [7, 320], // Duplicate detection
  ];
  for (const [n, ms] of stages) await stage(n, ms);

  try {
    const hash = await maybeHash(file);
    useStore.getState().updateDoc(docId, { contentHash: hash });
  } catch { /* noop */ }

  try {
    const extraction = await runExtraction(doc, file);
    await stage(8, 260); // cross-document reconciliation preview
    await stage(9, 220); // review required
    useStore.getState().updateDoc(docId, {
      status: extraction.method === "manual-entry-required" ? "manual-entry" : "extracted",
      pipelineStage: 9,
      extraction,
    });
    useStore.getState().toast({
      title: extraction.warnings.length ? "Document processed with findings" : "Document processed",
      body: extraction.warnings.length ? extraction.warnings[0] : `${doc.fileName} is ready for review and approval.`,
      tone: extraction.warnings.length ? "warn" : "success",
    });
  } catch (err) {
    useStore.getState().updateDoc(docId, {
      status: "error",
      pipelineStage: 9,
      error: err instanceof Error ? err.message : String(err),
    });
    useStore.getState().toast({
      title: "Extraction failed",
      body: `${doc.fileName}: ${err instanceof Error ? err.message : "unknown error"}. You can enter the data manually.`,
      tone: "error",
    });
  }
}

async function maybeHash(file: File | null): Promise<string | undefined> {
  if (!file) return undefined;
  try {
    const buf = await file.arrayBuffer();
    const d = await crypto.subtle.digest("SHA-1", buf);
    return Array.from(new Uint8Array(d))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return undefined;
  }
}
