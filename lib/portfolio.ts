/* ============================================================================
 * Loop Alpha — Institutional portfolios & financed emissions (PCAF-compatible)
 *
 * Wraps the engine's financed-emissions calculation (lib/calc/ghg.ts) with the
 * aggregation and data-quality labels the institutional workspace shows:
 * per-portfolio attribution, PCAF-style DQ (1 best → 5 worst), honest gaps.
 * ========================================================================== */
import type { Investee, Portfolio } from "./domain";
import { financedEmissions } from "./calc/ghg";

export const PCAF_DQ_LABEL: Record<number, string> = {
  1: "DQ 1 — audited investee emissions",
  2: "DQ 2 — reported, unaudited emissions",
  3: "DQ 3 — reported on entity scope with gaps",
  4: "DQ 4 — estimated (peer/turnover model)",
  5: "DQ 5 — rough estimate / minimal data",
};

export function pcafScoreOf(inv: Investee): 1 | 2 | 3 | 4 | 5 {
  const hasReported = typeof inv.investeeS1 === "number" && typeof inv.investeeS2 === "number";
  if (!hasReported) return inv.turnover && inv.peerIntensity ? 4 : 5;
  if (typeof inv.investeeS3 === "number") return 1;
  const hasAttributionBase =
    (inv.investeeEquityTotal !== undefined || inv.investeeDebtTotal !== undefined) ||
    inv.equitySharePct !== undefined;
  return hasAttributionBase ? 2 : 3;
}

export interface PortfolioAggregate {
  portfolio: Portfolio;
  investeeCount: number;
  outstandingSum: number;
  financedT: number; // attributed emissions
  estimatedShare: number; // share of financedT from estimates (0–1)
  dqAvg: number | null;
  gaps: string[]; // honest coverage notes
}

export function portfolioAggregates(
  portfolios: Portfolio[],
  investees: Investee[]
): { byPortfolio: PortfolioAggregate[]; total: number; byInvestee: ReturnType<typeof financedEmissions>["byInvestee"] } {
  const fe = financedEmissions(portfolios, investees);
  const byPortfolio: PortfolioAggregate[] = portfolios.map((p) => {
    const mine = investees.filter((i) => i.portfolioId === p.id);
    const mineFinanced = fe.byInvestee.filter((x) => x.investee.portfolioId === p.id);
    const allFin = mineFinanced.reduce((s, x) => s + x.t, 0);
    const estimatedT = mineFinanced
      .filter((x) => pcafScoreOf(x.investee) >= 4)
      .reduce((s, x) => s + x.t, 0);
    const gaps: string[] = [];
    const missingReport = mine.filter(
      (i) => typeof i.investeeS1 !== "number" || typeof i.investeeS2 !== "number"
    );
    if (missingReport.length > 0) gaps.push(`${missingReport.length} investee(s) without reported Scope 1+2`);
    const noAttribution = mine.filter(
      (i) => !i.investeeEquityTotal && !i.investeeDebtTotal && i.equitySharePct === undefined
    );
    if (noAttribution.length > 0) gaps.push(`${noAttribution.length} investee(s) without an attribution base — excluded from attribution`);
    return {
      portfolio: p,
      investeeCount: mine.length,
      outstandingSum: mine.reduce((s, i) => s + i.outstanding, 0),
      financedT: allFin,
      estimatedShare: allFin > 0 ? estimatedT / allFin : 0,
      dqAvg: mine.length ? mine.reduce((s, i) => s + pcafScoreOf(i), 0) / mine.length : null,
      gaps,
    };
  });
  return { byPortfolio, total: fe.total, byInvestee: fe.byInvestee };
}

/** Attribution share of a single investee (for display) — mirrors the engine formulas. */
export function attributionShare(inv: Investee): number | null {
  const debtEquity = (inv.investeeEquityTotal ?? 0) + (inv.investeeDebtTotal ?? 0);
  if (inv.type === "project-finance" || inv.type === "business-loan" || inv.type === "trade-finance") {
    if (debtEquity > 0) return inv.outstanding / debtEquity;
    if (inv.equitySharePct !== undefined) return inv.equitySharePct / 100;
  } else if (inv.investeeEquityTotal && inv.investeeEquityTotal > 0) {
    return inv.outstanding / inv.investeeEquityTotal;
  } else if (inv.equitySharePct !== undefined) {
    return inv.equitySharePct / 100;
  }
  return null;
}

export { financedEmissions };
