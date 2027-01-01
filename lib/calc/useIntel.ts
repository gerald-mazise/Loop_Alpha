"use client";

import { useMemo } from "react";
import {
  useCurrentCompany,
  useCompanyInvestees,
  useCompanyInstruments,
  useCompanyPortfolios,
  useCompanyRecords,
  useCompanyScreening,
  useStore,
} from "@/lib/store";
import { computeIntel, type Intel } from "./intel";
import { financedEmissions } from "./ghg";

export function useIntel(): { company: ReturnType<typeof useCurrentCompany>; intel: Intel | null } {
  const company = useCurrentCompany();
  const records = useCompanyRecords();
  const docs = useStore((s) => s.docs);
  const instruments = useCompanyInstruments();
  const screening = useCompanyScreening();
  const portfolios = useCompanyPortfolios();
  const investees = useCompanyInvestees();
  const overrides = useStore((s) => s.factorOverrides);
  const intel = useMemo(() => {
    if (!company) return null;
    /* Cat 15 — financed emissions come from the portfolio workspace (PCAF). */
    const financedT = financedEmissions(portfolios, investees).total;
    return computeIntel(company, records, docs, { instruments, screening, financedT, overrides });
  }, [company, records, docs, instruments, screening, portfolios, investees, overrides]);
  return { company, intel };
}
