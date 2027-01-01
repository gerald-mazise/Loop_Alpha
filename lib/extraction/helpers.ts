/* Shared extraction helpers */
export function findLabelLine(text: string, labels: string[], flags = "i"): string | null {
  const lines = text.split(/\r?\n/);
  for (const raw of lines) {
    for (const l of labels) {
      try {
        const rx = new RegExp(l, flags);
        if (rx.test(raw)) return raw;
      } catch { /* bad pattern */ }
    }
  }
  return null;
}

export function parseNum(s: string | number | undefined | null): number | undefined {
  if (s === undefined || s === null) return undefined;
  if (typeof s === "number") return isFinite(s) ? s : undefined;
  const cleaned = s.toString().replace(/[,\s\u00A0]/g, "").replace(/[^0-9.\-]/g, "");
  if (cleaned === "" || cleaned === "-" || cleaned === ".") return undefined;
  const n = Number(cleaned);
  return isFinite(n) ? n : undefined;
}

/** Normalise month values: "Jul", "Jul 2026", "2026-07", "07/2026" → yyyy-mm. */
export function normaliseMonth(v: unknown, periodYear = 2026): string | undefined {
  if (v === undefined || v === null) return undefined;
  const s = String(v).trim();
  if (!s) return undefined;
  let m = s.match(/(\d{4})[-/.](\d{1,2})/);
  if (m) return `${m[1]}-${String(Number(m[2])).padStart(2, "0")}`;
  m = s.match(/(\d{1,2})[-/.](\d{4})/);
  if (m) return `${m[2]}-${String(Number(m[1])).padStart(2, "0")}`;
  const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const mm = s.toLowerCase().match(/([a-z]{3})/);
  if (mm) {
    const idx = months.indexOf(mm[1]);
    if (idx >= 0) {
      const yMatch = s.match(/(20\d{2})/);
      const year = yMatch ? Number(yMatch[1]) : periodYear;
      return `${year}-${String(idx + 1).padStart(2, "0")}`;
    }
  }
  return undefined;
}

export function normaliseDate(v: unknown): string | undefined {
  if (!v) return undefined;
  const s = String(v).trim();
  const iso = s.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (iso) return `${iso[1]}-${String(Number(iso[2])).padStart(2, "0")}-${String(Number(iso[3])).padStart(2, "0")}`;
  const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const dm = s.match(/(\d{1,2})\s+([A-Za-z]{3,9})\s+(\d{4})/);
  if (dm) {
    const idx = months.findIndex((mo) => dm[2].toLowerCase().startsWith(mo));
    if (idx >= 0) return `${dm[3]}-${String(idx + 1).padStart(2, "0")}-${String(Number(dm[1])).padStart(2, "0")}`;
  }
  const slash = s.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (slash) return `${slash[3]}-${String(Number(slash[2])).padStart(2, "0")}-${String(Number(slash[1])).padStart(2, "0")}`;
  return undefined;
}
