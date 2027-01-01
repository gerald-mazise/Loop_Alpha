/* Officer-friendly opportunity summaries (wraps the derivation engine). */
import type { Company } from "@/lib/domain";
import type { Intel } from "./intel";
import { deriveOpportunities } from "./opportunities";

export interface OpportunitySummary {
  title: string;
  capex: number;
  netAnnual: number;
  flag: boolean;
  basedOn: string[];
}

export function derivedOpportunitySummaries(company: Company, intel: Intel): OpportunitySummary[] {
  return deriveOpportunities(company, intel).map((d) => ({
    title: d.title,
    capex: d.capex,
    netAnnual: d.annualSaving + d.extraRevenue - d.annualOpexChange,
    flag: d.hasIllustrativeInput,
    basedOn: d.basedOn,
  }));
}
