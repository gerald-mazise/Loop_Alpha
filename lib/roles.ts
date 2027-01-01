/* ============================================================================
 * Loop Alpha — People & responsibility layer (professional roles)
 * Role personas for the workspace, the navigation they can operate, and the
 * responsibility (RACI) template each company starts from.
 * Personas are a PROTOTYPE affordance: in production these are named users.
 * ========================================================================== */
import type { IndustryId, RoleId, ResponsibilityRow } from "./domain";

export interface RoleDef {
  id: RoleId;
  label: string;
  dept: string;
  mandate: string;
  /** Routes this role can operate (others are visible read-only). */
  pages: string[];
  accent: string;
}

export const ROLES: RoleDef[] = [
  {
    id: "sustainability-officer",
    label: "Sustainability Officer",
    dept: "Executive / ESG office",
    mandate: "Owns the inventory, the scope 3 screening and the public report.",
    pages: ["overview", "ghg", "compliance", "people", "audit", "reports", "business"],
    accent: "turq",
  },
  {
    id: "carbon-accountant",
    label: "Carbon Accountant",
    dept: "ESG office",
    mandate: "Owns emission factors, dual Scope 2 and every calculation run.",
    pages: ["ghg", "factors", "audit", "reports", "overview"],
    accent: "teal",
  },
  {
    id: "esg-controller",
    label: "ESG Controller",
    dept: "ESG office",
    mandate: "Signs off data quality, screening reviews and portfolio disclosures.",
    pages: ["ghg", "audit", "reports", "portfolio", "people"],
    accent: "lime",
  },
  {
    id: "circular-economy",
    label: "Circular Economy Lead",
    dept: "Operations",
    mandate: "Waste routes, treatment evidence, recovery rate and by-product revenue.",
    pages: ["overview", "ghg", "business"],
    accent: "turq",
  },
  {
    id: "procurement",
    label: "Procurement Lead",
    dept: "Procurement",
    mandate: "Supplier evidence, raw-material data and the spend-based fallbacks that replace it.",
    pages: ["business", "ghg", "overview"],
    accent: "amber",
  },
  {
    id: "compliance-officer",
    label: "Compliance Officer",
    dept: "Legal & regulatory",
    mandate: "Regulatory register, deadlines and filing evidence.",
    pages: ["compliance", "audit", "overview"],
    accent: "coral",
  },
  {
    id: "finance-analyst",
    label: "Finance Analyst",
    dept: "Finance",
    mandate: "Cost splits, capex cases and savings validation.",
    pages: ["business", "reports", "overview"],
    accent: "amber",
  },
  {
    id: "auditor",
    label: "Internal Auditor",
    dept: "Assurance",
    mandate: "Read-only trace: every number back to evidence, every run replayed.",
    pages: ["audit", "reports", "ghg", "overview"],
    accent: "slate",
  },
  {
    id: "facility-owner",
    label: "Facility / Energy Manager",
    dept: "Operations",
    mandate: "Meters, breakdowns, fuel logs and the monthly energy story.",
    pages: ["business", "overview", "ghg"],
    accent: "amber",
  },
];

export function roleDef(id: RoleId): RoleDef | undefined {
  return ROLES.find((r) => r.id === id);
}

export function roleLabel(id: RoleId): string {
  return roleDef(id)?.label ?? id;
}

/** Navigation visible to a persona (null = full owner access). */
export function accessNav<T extends { href: string; key: string }>(items: T[], persona: RoleId | null): T[] {
  if (!persona) return items;
  const def = roleDef(persona);
  if (!def) return items;
  return items.filter((i) => {
    /* core shell routes stay for everyone */
    if (["overview", "people", "chat"].includes(i.key)) return true;
    return def.pages.some((p) => i.href.includes(p));
  });
}

/** One route each persona lands on when entering the workspace. */
export const ROLE_HOME: Record<RoleId, string> = {
  "sustainability-officer": "/app/app",
  "carbon-accountant": "/app/ghg",
  "esg-controller": "/app/reports",
  "circular-economy": "/app/business",
  procurement: "/app/business",
  "compliance-officer": "/app/compliance",
  "finance-analyst": "/app/business",
  auditor: "/app/audit",
  "facility-owner": "/app/business",
};

/* ---------------------------------------------------------------------------
 * Responsibility (RACI) template — the accountability spine of the prototype.
 * approver = accountable for the decision; owner = responsible for doing it.
 * ------------------------------------------------------------------------- */
export interface RespTemplate {
  task: string;
  owner: RoleId;
  reviewer?: RoleId;
  approver?: RoleId;
  supportDept?: string;
  cadence: string; // shown in UI, not stored
  industries?: IndustryId[]; // undefined = every industry
  /** Row applies to financial-institution profiles only (Cat 15 work). */
  financialProfileOnly?: boolean;
}

export const RESP_TEMPLATE: RespTemplate[] = [
  {
    task: "Review & approve monthly utility records into the operational evidence base",
    owner: "facility-owner",
    reviewer: "sustainability-officer",
    cadence: "monthly",
    supportDept: "Operations",
  },
  {
    task: "Verify emission factors in use; log any company-confirmed override with a basis",
    owner: "carbon-accountant",
    approver: "esg-controller",
    cadence: "quarterly",
  },
  {
    task: "Check retirement/ownership evidence for every renewable instrument before a market-based Scope 2 claim",
    owner: "carbon-accountant",
    approver: "sustainability-officer",
    cadence: "annual (at instrument issuance)",
  },
  {
    task: "Scope 3 screening review — confirm relevance, status and justification per category",
    owner: "sustainability-officer",
    approver: "esg-controller",
    cadence: "annual",
  },
  {
    task: "Collect treatment-method evidence from the waste contractor; close the generated-vs-treated gap",
    owner: "circular-economy",
    cadence: "monthly until complete",
  },
  {
    task: "Cycle supplier evidence requests for the categories still running on spend-based estimation",
    owner: "procurement",
    reviewer: "sustainability-officer",
    cadence: "quarterly",
    industries: ["food", "manufacturing", "mining", "agriculture", "retail"],
  },
  {
    task: "Regulatory register review — confirm applicable frameworks, deadlines and filing evidence",
    owner: "compliance-officer",
    approver: "sustainability-officer",
    cadence: "quarterly",
  },
  {
    task: "Collect investee emissions data and attribution bases; maintain PCAF-style data-quality scores",
    owner: "esg-controller",
    cadence: "quarterly",
    financialProfileOnly: true,
  },
];

export function defaultResponsibilities(
  companyId: string,
  team: Array<{ id: string; role: RoleId }>,
  opts: { isFinancial?: boolean; industry: IndustryId }
): Omit<ResponsibilityRow, "id" | "companyId" | "createdAt">[] {
  const byRole = (role: RoleId) => team.find((m) => m.role === role)?.id;
  return RESP_TEMPLATE.filter(
    (t) =>
      (!t.financialProfileOnly || opts.isFinancial) &&
      (!t.industries || t.industries.includes(opts.industry))
  ).map((t) => ({
    task: t.task,
    ownerMemberId: byRole(t.owner),
    reviewerMemberId: t.reviewer ? byRole(t.reviewer) : undefined,
    approverMemberId: t.approver ? byRole(t.approver) : undefined,
    supportDept: t.supportDept,
    status: "open" as const,
  }));
}

export function memberLabel(team: Array<{ id: string; name: string; role: RoleId }>, id?: string): string {
  if (!id) return "—";
  const m = team.find((x) => x.id === id);
  if (!m) return "—";
  return `${m.name} · ${roleLabel(m.role)}`;
}
