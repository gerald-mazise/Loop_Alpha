"use client";

/*
 * Financed Emissions — institutional workspace (Scope 3 Category 15).
 * PCAF-compatible attribution: outstanding / (investee equity + debt),
 * honest data-quality scoring per investee, portfolio aggregates, and the
 * explicit statement that investee data is requested (not assumed).
 */
import { useMemo, useState } from "react";
import { Landmark, Plus, ScrollText, Sigma, Trash2 } from "lucide-react";
import { PageTitle, Badge, Button, GlassCard, SectionHeader, Stat, EmptyState } from "@/components/ui/primitives";
import { Field, Input, Select } from "@/components/ui/forms";
import { useStore, useCurrentCompany } from "@/lib/store";
import { portfolioAggregates, pcafScoreOf, PCAF_DQ_LABEL } from "@/lib/portfolio";
import { fmtNum, fmtMoney } from "@/lib/format";
import type { InvestmentType } from "@/lib/domain";

const TYPE_LABEL: Record<InvestmentType, string> = {
  equity: "Listed/unlisted equity",
  "business-loan": "Business loan or credit line",
  "project-finance": "Project finance",
  "trade-finance": "Trade finance",
  "green-bond": "Green bond / sustainability note",
  "sovereign-debt": "Sovereign debt",
  other: "Other instrument",
};

export default function PortfolioPage() {
  const company = useCurrentCompany();
  const hydrated = useStore((s) => s.hydrated);
  const portfoliosAll = useStore((s) => s.portfolios);
  const currentCompanyId = useStore((s) => s.currentCompanyId);
  const investeesAll = useStore((s) => s.investees);
  const addPortfolio = useStore((s) => s.addPortfolio);
  const removePortfolio = useStore((s) => s.removePortfolio);
  const upsertInvestee = useStore((s) => s.upsertInvestee);
  const removeInvestee = useStore((s) => s.removeInvestee);

  /* guard: institutional profile only (placed AFTER the hook chain) */
  const portfolios = useMemo(() => portfoliosAll.filter((p) => p.companyId === currentCompanyId), [portfoliosAll, currentCompanyId]);
  const investees = useMemo(() => investeesAll.filter((i) => portfolios.some((p) => p.id === i.portfolioId)), [investeesAll, portfolios]);
  const agg = useMemo(() => portfolioAggregates(portfolios, investees), [portfolios, investees]);

  const [newPortfolioName, setNewPortfolioName] = useState("");
  const [openInvForm, setOpenInvForm] = useState<string | null>(null); // portfolioId

  if (!hydrated || !company) return null;
  if (!company.isFinancial) {
    return (
      <div>
        <PageTitle title="Financed Emissions" />
        <EmptyState
          icon={<Landmark size={22} />}
          title="This workspace is for financial-institution profiles"
          body="Financed emissions (Scope 3 Cat 15) follow when you lend or invest. Your company profile is an operating company — screening keeps Cat 15 not-applicable with that justification."
          action={<Button onClick={() => globalThis.scrollTo({ top: 0 })}>Back to Overview</Button>}
        />
      </div>
    );
  }

  const currency = company.currencySymbol ?? "US$";

  return (
    <div className="space-y-6">
      <PageTitle
        title="Financed Emissions"
        subtitle="Scope 3 Cat 15: attribution of investee emissions to you, per PCAF-compatible formulas, with honest data-quality scoring per exposure."
        actions={<Badge tone="teal"><Landmark size={12} /> Institutional profile</Badge>}
      />

      <div className="grid md:grid-cols-4 gap-4">
        <Stat icon={<Sigma size={15} />} label="Financed emissions" value={fmtNum(agg.total, 1)} unit="tCO2e" tone="teal" foot="attributed via Cat 15" />
        <Stat icon={<Landmark size={15} />} label="Portfolios" value={String(portfolios.length)} tone="turq" foot={`${investees.length} exposures tracked`} />
        <Stat
          icon={<ScrollText size={15} />}
          label="Estimated share"
          value={agg.total > 0 ? `${Math.round((agg.byPortfolio.reduce((s, p) => s + p.estimatedShare * p.financedT, 0) / Math.max(agg.total, 1e-9)) * 100)}%` : "—"}
          tone="amber"
          foot="from peer/turnover models (DQ 4–5)"
        />
        <Stat
          icon={<ScrollText size={15} />}
          label="Reported exposures"
          value={String(investees.filter((i) => pcafScoreOf(i) <= 3).length)}
          tone="lime"
          foot="reported investee emissions"
        />
      </div>

      <GlassCard>
        <SectionHeader
          title="Add exposure"
          subtitle="Financial-profile capability: create a portfolio, then add investees with their attribution data and reported emissions."
          icon={<Plus size={16} />}
          actions={
            <div className="flex gap-2">
              <Input value={newPortfolioName} onChange={(e) => setNewPortfolioName(e.target.value)} placeholder="Portfolio name — e.g. MSE lending book 2026" className="w-[260px]" />
              <Button
                size="sm"
                disabled={!newPortfolioName.trim()}
                onClick={() => {
                  addPortfolio({ id: `pf-${Date.now().toString(36)}`, companyId: company.id, name: newPortfolioName.trim(), createdAt: Date.now() });
                  setNewPortfolioName("");
                }}
              >
                <Plus size={13} /> Create
              </Button>
            </div>
          }
        />
      </GlassCard>

      {portfolios.length === 0 ? (
        <EmptyState
          icon={<Landmark size={22} />}
          title="No portfolios yet"
          body="Create the first portfolio, then add your instruments — equity, business loans, project finance, trade finance or bonds."
        />
      ) : (
        portfolios.map((p) => {
          const a = agg.byPortfolio.find((x) => x.portfolio.id === p.id);
          const mine = investees.filter((i) => i.portfolioId === p.id);
          return (
            <GlassCard key={p.id} padded={false} className="overflow-hidden">
              <div className="p-5 pb-3">
                <SectionHeader
                  title={p.name}
                  subtitle={a ? `Attributed: ${fmtNum(a.financedT, 1)} tCO2e · ${fmtMoney(a.outstandingSum, currency)} outstanding · ${mine.length} exposure(s)` : undefined}
                  icon={<Landmark size={16} />}
                  actions={
                    <>
                      <Button size="sm" variant="glass" onClick={() => setOpenInvForm(openInvForm === p.id ? null : p.id)}>
                        <Plus size={13} /> Add investee
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => removePortfolio(p.id)} title="Remove portfolio and its investees">
                        <Trash2 size={13} />
                      </Button>
                    </>
                  }
                  className="mb-0"
                />
              </div>
              {a && a.gaps.length > 0 && (
                <div className="px-5 pb-2">
                  {a.gaps.map((g, i) => (
                    <div key={i} className="mb-1 rounded-xl bg-amber-50/70 border border-amber-200/60 px-3 py-1.5 text-[11px] text-[#6a4a08]">
                      Honest gap: {g}
                    </div>
                  ))}
                </div>
              )}

              {openInvForm === p.id && (
                <div className="px-5 pb-3"><InvesteeForm portfolioId={p.id} onDone={() => setOpenInvForm(null)} /></div>
              )}

              <div className="border-t border-white/50">
                {mine.length === 0 ? (
                  <p className="px-5 py-3 text-[12px] text-brand-slate/65">No exposures yet in this portfolio.</p>
                ) : (
                  <div className="divide-y divide-white/40">
                    {mine.map((inv) => {
                      const attr = (inv.investeeEquityTotal ?? 0) + (inv.investeeDebtTotal ?? 0);
                      const share = attr > 0 ? inv.outstanding / attr : inv.equitySharePct !== undefined ? inv.equitySharePct / 100 : null;
                      const emis = (inv.investeeS1 ?? 0) + (inv.investeeS2 ?? 0);
                      const setattr = share !== null ? emis * share : 0;
                      const dq = pcafScoreOf(inv);
                      return (
                        <div key={inv.id} className="px-5 py-3">
                          <div className="flex flex-wrap items-start gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[13px] font-semibold text-brand-ink">{inv.name}</span>
                                <Badge tone="turq">{TYPE_LABEL[inv.type]}</Badge>
                                <Badge tone={dq <= 2 ? "lime" : dq <= 3 ? "amber" : "coral"}>{PCAF_DQ_LABEL[dq]}</Badge>
                                {inv.isSynthetic && <Badge tone="outline">synthetic</Badge>}
                              </div>
                              <div className="text-[11.5px] text-brand-slate/70 mt-1">
                                Outstanding {fmtMoney(inv.outstanding, currency)}
                                {attr > 0 ? ` · attribution base ${fmtMoney(attr, currency)}` : ""}
                                {share !== null ? ` · attribution share ≈ ${(share * 100).toFixed(1)}%` : " · attribution data missing — excluded honestly"}
                                {" · "}
                                {emis > 0 ? `investee S1+S2 ${fmtNum(emis, 0)} tCO2e` : "no reported emissions"}
                                {typeof inv.investeeS3 === "number" ? ` · S3 ${fmtNum(inv.investeeS3, 0)}` : ""}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="num-tabular font-heading font-bold text-[16px] text-brand-ink">{share !== null ? fmtNum(setattr, 1) : "—"} <span className="text-[10px] text-brand-slate/55 font-semibold">tCO2e</span></div>
                              <div className="text-[10px] text-brand-slate/55">attributed to {company?.name}</div>
                            </div>
                            <Button size="sm" variant="ghost" onClick={() => removeInvestee(inv.id)} title="Remove exposure">
                              <Trash2 size={13} />
                            </Button>
                          </div>
                          {emis === 0 && (inv.turnover || inv.peerIntensity) && (
                            <div className="mt-1.5 rounded-xl bg-amber-50/60 border border-amber-200/50 px-3 py-1.5 text-[11px] text-[#6a4a08]">
                              Estimated path: turnover-based peer intensity applied (labelled, DQ 4–5). Send an emission request to replace it with reported data.
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </GlassCard>
          );
        })
      )}

      <p className="text-[11px] text-brand-slate/60 max-w-[780px]">
        Formulas follow the canonical PCAF shapes (S1+S2 attribution by outstanding ÷ (investee equity + debt); equity-share
        shorthand where totals are unavailable). Investee data is requested, never invented — estimates are labelled and
        scored DQ 4–5 until replaced by reported values. This demo is not a substitute for an audited PCAF process.
      </p>
    </div>
  );
}

/* ---------------- add-investee form ---------------- */
function InvesteeForm({ portfolioId, onDone }: { portfolioId: string; onDone: () => void }) {
  const currency = useStore((s) => s.companies.find((c) => c.id === s.currentCompanyId)?.currencySymbol ?? "US$");
  const upsertInvestee = useStore((s) => s.upsertInvestee);
  const [name, setName] = useState("");
  const [type, setType] = useState<InvestmentType>("business-loan");
  const [outstanding, setOutstanding] = useState("");
  const [eq, setEq] = useState("");
  const [debt, setDebt] = useState("");
  const [s1, setS1] = useState("");
  const [s2, setS2] = useState("");
  const [s3, setS3] = useState("");
  const [turnover, setTurnover] = useState("");
  const [peer, setPeer] = useState("");

  const num = (v: string) => (v.trim() === "" ? undefined : Number(v));
  const canSubmit = name.trim() !== "" && outstanding !== "" && isFinite(Number(outstanding));

  return (
    <div className="rounded-xl border border-white/70 bg-white/60 p-4">
      <div className="grid md:grid-cols-4 gap-3">
        <Field label="Investee name" required>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Masuwo Aggregates (Pvt)" />
        </Field>
        <Field label="Instrument type">
          <Select value={type} onChange={(e) => setType(e.target.value as InvestmentType)}>
            {(Object.keys(TYPE_LABEL) as InvestmentType[]).map((t) => (
              <option key={t} value={t}>{TYPE_LABEL[t]}</option>
            ))}
          </Select>
        </Field>
        <Field label={`Outstanding (${currency})`} required>
          <Input inputMode="decimal" value={outstanding} onChange={(e) => setOutstanding(e.target.value)} placeholder="450000" />
        </Field>
        <Field label={`Investee equity total (${currency})`} hint={type === "equity" ? undefined : "leave empty for loans ÷ (eq + debt)"} >
          <Input inputMode="decimal" value={eq} onChange={(e) => setEq(e.target.value)} />
        </Field>
        <Field label={`Investee debt total (${currency})`}>
          <Input inputMode="decimal" value={debt} onChange={(e) => setDebt(e.target.value)} />
        </Field>
        <Field label="Investee Scope 1 (tCO2e)" hint="reported — leave empty if not yet">
          <Input inputMode="decimal" value={s1} onChange={(e) => setS1(e.target.value)} />
        </Field>
        <Field label="Investee Scope 2 (tCO2e)">
          <Input inputMode="decimal" value={s2} onChange={(e) => setS2(e.target.value)} />
        </Field>
        <Field label="Investee Scope 3 (tCO2e, optional)">
          <Input inputMode="decimal" value={s3} onChange={(e) => setS3(e.target.value)} />
        </Field>
        <Field label="Turnover (estimation path; optional)" hint="only if emissions not reported">
          <Input inputMode="decimal" value={turnover} onChange={(e) => setTurnover(e.target.value)} />
        </Field>
        <Field label="Peer intensity (tCO2e per $m; optional)">
          <Input inputMode="decimal" value={peer} onChange={(e) => setPeer(e.target.value)} />
        </Field>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={onDone}>Cancel</Button>
        <Button
          size="sm"
          disabled={!canSubmit}
          onClick={() => {
            upsertInvestee({
              id: `inv-${Date.now().toString(36)}`,
              portfolioId,
              name: name.trim(),
              type,
              outstanding: Number(outstanding),
              investeeEquityTotal: num(eq),
              investeeDebtTotal: num(debt),
              investeeS1: num(s1) ?? null,
              investeeS2: num(s2) ?? null,
              investeeS3: num(s3) ?? null,
              turnover: num(turnover),
              peerIntensity: num(peer),
              evidenceDocIds: [],
              notes: "Added in the financed-emissions workspace",
            });
            onDone();
          }}
        >
          Add exposure
        </Button>
      </div>
    </div>
  );
}
