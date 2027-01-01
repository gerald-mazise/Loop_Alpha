/* Number & money display helpers (display layer only — engines keep raw numbers) */
export function fmtNum(n: number | null | undefined, digits = 0): string {
  if (n === null || n === undefined || !isFinite(n)) return "—";
  return n.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: n !== 0 && Math.abs(n) < 10 ? Math.min(1, digits) : 0 });
}

export function fmtK(n: number | null | undefined, digits = 1): string {
  if (n === null || n === undefined || !isFinite(n)) return "—";
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${(n / 1_000_000).toLocaleString("en-US", { maximumFractionDigits: Math.max(digits, 1) })}M`;
  if (abs >= 10_000) return `${(n / 1_000).toLocaleString("en-US", { maximumFractionDigits: digits })}k`;
  return fmtNum(n, digits);
}

export function fmtMoney(n: number | null | undefined, symbol: string, digits = 0): string {
  if (n === null || n === undefined || !isFinite(n)) return "—";
  return `${symbol}${fmtNum(n, digits)}`;
}

export function fmtPct(n: number | null | undefined, digits = 1): string {
  if (n === null || n === undefined || !isFinite(n)) return "—";
  return `${(n * 100).toFixed(digits)}%`;
}

export function monthLabel(mm: string): string {
  const [y, m] = mm.split("-").map(Number);
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${names[(m ?? 1) - 1] ?? "?"} ${y}`;
}
