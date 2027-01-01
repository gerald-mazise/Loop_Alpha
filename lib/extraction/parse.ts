/* ============================================================================
 * Loop Alpha — Format parsers (client-side, real extraction)
 * PDF → pdfjs-dist text · XLSX/XLS → SheetJS · CSV → papaparse
 * DOCX → mammoth · TXT → text · images → manual-entry fallback
 * ========================================================================== */

export interface ParsedFile {
  method: string;
  text: string; // flattened text (for PDF/DOCX/TXT)
  rows: Record<string, unknown>[]; // structured rows (sheets/csv)
  pages: number;
  charCount: number;
  hash: string;
}

export async function sha1Hex(buf: ArrayBuffer): Promise<string> {
  try {
    const d = await crypto.subtle.digest("SHA-1", buf);
    return Array.from(new Uint8Array(d))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return `h-${buf.byteLength}`;
  }
}

/* ------------------------------- PDF ------------------------------- */
export async function parsePdf(data: Uint8Array): Promise<{ text: string; pages: number }> {
  const pdfjs = await import("pdfjs-dist");
  (pdfjs as unknown as { GlobalWorkerOptions: { workerSrc: string } }).GlobalWorkerOptions.workerSrc =
    "/pdf.worker.min.mjs";
  const doc = await pdfjs.getDocument({ data, isEvalSupported: false, useSystemFonts: true }).promise;
  const chunks: string[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    let lastY: number | null = null;
    let line = "";
    for (const item of tc.items) {
      const it = item as { str?: string; transform?: number[] };
      const y = it.transform?.[5] ?? 0;
      if (it.str) {
        if (lastY !== null && Math.abs(y - lastY) > 2) {
          chunks.push(line.trimEnd());
          line = "";
        }
        line += it.str + (it.str === " " ? "" : "");
        lastY = y;
      }
    }
    if (line) chunks.push(line.trimEnd());
    chunks.push(`<<PAGE ${p}>>`);
  }
  return { text: chunks.join("\n"), pages: doc.numPages };
}

/* ------------------------------- Sheets ------------------------------- */
export async function parseSheet(data: ArrayBuffer): Promise<Record<string, unknown>[]> {
  const XLSX = await import("xlsx");
  const wb = XLSX.read(data, { type: "array", cellDates: true });
  const rows: Record<string, unknown>[] = [];
  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name];
    const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: "", raw: false });
    for (const r of json) rows.push({ ...r, __sheet: name });
  }
  return rows;
}

/* ------------------------------- CSV ------------------------------- */
export async function parseCsv(text: string): Promise<Record<string, unknown>[]> {
  const Papa = (await import("papaparse")).default;
  const res = Papa.parse<Record<string, unknown>>(text, { header: true, skipEmptyLines: true, transformHeader: (h) => h.trim() });
  return res.data;
}

/* ------------------------------- DOCX ------------------------------- */
export async function parseDocx(data: ArrayBuffer): Promise<string> {
  const mammoth = (await import("mammoth/mammoth.browser")).default as unknown as {
    extractRawText: (opts: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }>;
  };
  const res = await mammoth.extractRawText({ arrayBuffer: data });
  return res.value;
}

/* ------------------------------- Router ------------------------------- */
export async function parseAnyFile(file: File): Promise<ParsedFile> {
  const name = file.name.toLowerCase();
  const buf = await file.arrayBuffer();
  const hash = await sha1Hex(buf);

  if (name.endsWith(".pdf") || file.type === "application/pdf") {
    const { text, pages } = await parsePdf(new Uint8Array(buf));
    const flat = text;
    return { method: "pdf-text", text: flat, rows: [], pages, charCount: flat.length, hash };
  }
  if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
    const rows = await parseSheet(buf);
    const text = rows.map((r) => Object.entries(r).map(([k, v]) => `${k}: ${String(v)}`).join(" | ")).join("\n");
    return { method: "xlsx-cells", text, rows, pages: 1, charCount: text.length, hash };
  }
  if (name.endsWith(".csv")) {
    const text = new TextDecoder().decode(buf);
    const rows = await parseCsv(text);
    return { method: "csv-parse", text, rows, pages: 1, charCount: text.length, hash };
  }
  if (name.endsWith(".docx")) {
    const text = await parseDocx(buf);
    return { method: "docx-text", text, rows: [], pages: 1, charCount: text.length, hash };
  }
  if (name.endsWith(".txt") || name.endsWith(".md") || file.type.startsWith("text/")) {
    const text = new TextDecoder().decode(buf);
    return { method: "txt", text, rows: [], pages: 1, charCount: text.length, hash };
  }
  if (/\.(png|jpe?g|gif|webp|bmp|tiff?)$/.test(name) || file.type.startsWith("image/")) {
    return { method: "image-unsupported", text: "", rows: [], pages: 1, charCount: 0, hash };
  }
  // Unknown: try text
  try {
    const text = new TextDecoder().decode(buf.slice(0, 400_000));
    return { method: "txt-guess", text, rows: [], pages: 1, charCount: text.length, hash };
  } catch {
    return { method: "unknown", text: "", rows: [], pages: 0, charCount: 0, hash };
  }
}
