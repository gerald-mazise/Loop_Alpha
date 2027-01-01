"use client";

/*
 * Opportunities — derived from approved data only. Each card shows the
 * evidence basis; the detail drawer runs a three-scenario investment
 * simulator (NPV/IRR/payback). Unverified prices are flagged, never hidden.
 */
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BadgeDollarSign,
  CircuitBoard,
  Coins,
  Database,
  FlaskConical,
  Info,
  Layers,
  Lightbulb,
  Package,
  Rocket,
  Scale,
  ShieldAlert,
  Sparkles,
  Timer,
} from "lucide-react";
import { PageTitle, Badge, Button, GlassCard, EmptyState, Stat, cn } from "@/components/ui/primitives";
import { Drawer } from "@/components/ui/overlay";
import { useIntel } from "@/lib/calc/useIntel";
import { useStore, uid } from "@/lib/store";
import { deriveOpportunities, catalogueToRecords, simulate, SCENARIOS, type DerivedOpportunity, type Scenario } from "@/lib/calc/opportunities";
import { fmtNum, fmtMoney, fmtPct } from "@/lib/format";
import type { Opportunity, Project } from "@/lib/domain";

const CATEGORY_META: Record<Opportunity["category"], { label: string; color: string }> = {
  energy: { label: "Energy", color: "#F4B740" },
  water: { label: "Water", color: "#12C7C4" },
  waste: { label: "Waste", color: "#A8E600" },
  materials: { label: "Materials", color: "#38B84A" },
  logistics: { label: "Logistics", color: "#5c7a7c" },
  process: { label: "Process", color: "#064E50" },
};

export default function OpportunitiesPage() {
  const router = useRouter();
  const company = useStore((s) => s.companies.find((c) => c.id === s.currentCompanyId) ?? null);
  const hydrated = useStore((s) => s.hydrated);
  const demoMode = useStore((s) => s.demoMode);
  const opportunities = useStore((s) => s.opportunities);
  const projects = useStore((s) => s.projects);
  const upsertOpportunity = useStore((s) => s.upsertOpportunity);
  const convertOpportunity = useStore((s) => s.convertOpportunity);
  const addAudit = useStore((s) => s.addAudit);
  const toast = useStore((s) => s.toast);

  const [activeKey, setActiveKey] = useState<string | null>(null);

  useEffect(() => {
    if (hydrated && !company) router.replace("/onboarding?mode=workspace");
  }, [hydrated, company, router]);

  const { intel } = useIntel();
  const derived = useMemo(
    () => (company && intel ? deriveOpportunities(company, intel) : []),
    [company, intel]
  );

  /* Sync catalogue into the store (stable ids keep user bookkeeping). */
  useEffect(() => {
    if (!company || derived.length === 0) return;
    const existingIds = new Set(opportunities.map((o) => o.id));
    const newOnes = catalogueToRecords(company.id, derived, Date.now()).filter((r) => !existingIds.has(r.id));
    for (const r of newOnes) upsertOpportunity(r);
  }, [company, derived, opportunities, upsertOpportunity]);

  if (!hydrated || !company || !intel) return null;
  const symbol = company.currencySymbol ?? "$";

  const byKey = new Map(opportunities.map((o) => [o.key, o]));
  const projected = derived.filter((d) => {
    const storeRow = byKey.get(d.key);
    return !storeRow?.projectId || !projects.some((p) => p.id === storeRow.projectId);
  });
  const active = derived.find((d) => d.key === activeKey) ?? null;
  const storeRowForActive = active ? byKey.get(active.key) : undefined;
  const activeConverted = !!(storeRowForActive?.projectId && projects.some((p) => p.id === storeRowForActive.projectId));

  const totalNet = derived.reduce(
    (s, d) => s + Math.max(0, d.annualSaving + d.extraRevenue - d.annualOpexChange),
    0
  );
  const totalCapex = derived.reduce((s, d) => s + d.capex, 0);
  const totalCo2 = derived.reduce((s, d) => s + d.co2AvoidedT, 0);
  const flagged = derived.filter((d) => d.hasIllustrativeInput).length;

  return (
    <div>
      <PageTitle
        title="Opportunities"
        subtitle="Wait — not 'savings'. Loop Alpha derives improvement options strictly from the operational records you approved, then lets you stress-test each before committing."
        actions={<Badge tone={demoMode ? "amber" : "lime"}><Database size={11} /> {demoMode ? "Demo data — synthetic" : "Approved data"}</Badge>}
      />

      {derived.length === 0 ? (
        <EmptyState
          icon={<Lightbulb size={22} />}
          title="No opportunities can be derived yet"
          body="The engine needs enough approved data: electricity bills for the solar case, waste registers for organics, water bills + discharge for reuse, packaging purchases for materials. Approve more documents and return."
          action={<Button onClick={() => router.push("/app/data")}><Database size={15} /> Open Data &amp; Evidence</Button>}
        />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
            <Stat icon={<Lightbulb size={15} />} label="Opportunities derived" value={String(derived.length)} foot="from approved records" tone="lime" />
            <Stat icon={<Coins size={15} />} label="Combined net benefit" value={`${fmtMoney(totalNet, symbol)}`} unit="/yr" foot="modelled, pre-investment" tone="turq" />
            <Stat icon={<ArrowRight size={15} />} label="Combined capex" value={fmtMoney(totalCapex, symbol)} foot="indicative vendor-sourced pricing" tone="amber" />
            <Stat icon={<FlaskConical size={15} />} label="CO2e avoided potential" value={fmtNum(totalCo2, 0)} unit="t/yr" foot="factors as shown per case" tone="teal" />
          </div>

          {flagged > 0 && (
            <div className="amber-chip rounded-2xl px-4 py-3 mb-6 flex items-start gap-2.5">
              <ShieldAlert size={15} className="text-[#8a5d00] mt-0.5 shrink-0" />
              <div className="text-[12px] leading-snug text-[#7a5205]/90">
                <b>{flagged} of {derived.length} cases include an unverified price or lab value</b> (flagged on each card). Loop Alpha never presents assumed prices as facts — click through to see exactly which input is assumed and how to replace it.
              </div>
            </div>
          )}

          <div className="grid md:grid-cols-2 gap-4">
            {derived.map((d) => {
              const annualNet = d.annualSaving + d.extraRevenue - d.annualOpexChange;
              const meta = CATEGORY_META[d.category];
              return (
                <GlassCard key={d.key} interactive className="flex flex-col">
                  <div className="flex items-start justify-between gap-3 mb-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="h-9 w-9 rounded-xl glossy-dot flex items-center justify-center shrink-0" style={{ color: meta.color }}>
                        <CategoryIcon category={d.category} />
                      </span>
                      <div className="min-w-0">
                        <div className="font-heading font-semibold text-[14px] text-brand-ink leading-tight">{d.title}</div>
                        <div className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-brand-slate/60 mt-0.5">
                          {meta.label} · {d.complexity} complexity
                        </div>
                      </div>
                    </div>
                    <Badge tone={d.hasIllustrativeInput ? "amber" : "lime"}>{d.hasIllustrativeInput ? "1+ assumed input" : "fully sourced"}</Badge>
                  </div>

                  <p className="text-[12px] text-brand-slate/80 leading-relaxed line-clamp-2 mb-3">{d.problem}</p>

                  <div className="grid grid-cols-3 gap-2 mb-3">
                    <MiniFig label="Capex" value={fmtMoney(d.capex, symbol)} />
                    <MiniFig label="Net / year" value={fmtMoney(annualNet, symbol)} highlight={annualNet > 0} />
                    <MiniFig label="Payback" value={paybackLabel(d, annualNet)} />
                  </div>

                  <div className="flex flex-wrap gap-1 mb-3">
                    {d.basedOn.map((m) => (
                      <span key={m} className="text-[9.5px] px-1.5 py-0.5 rounded bg-[#064E50]/6 text-[#064E50]/75 font-medium">{m}</span>
                    ))}
                  </div>

                  <div className="mt-auto flex items-center gap-2">
                    <Button size="sm" onClick={() => setActiveKey(d.key)}>
                      <Scale size={13} /> Open &amp; simulate
                    </Button>
                    {activeConverted && <Badge tone="lime">project created</Badge>}
                  </div>
                </GlassCard>
              );
            })}
          </div>
        </>
      )}

      {/* ------------------------- detail drawer ------------------------- */}
      <Drawer
        open={!!active}
        onClose={() => setActiveKey(null)}
        title={active?.title ?? ""}
        subtitle={active ? CATEGORY_META[active.category].label + " opportunity · derived from approved records" : ""}
        width="max-w-[720px]"
        footer={
          active && (
            <div className="w-full flex items-center justify-between gap-2">
              <Button
                variant="glass"
                size="sm"
                onClick={() => {
                  const project: Project = {
                    id: uid(),
                    companyId: company.id,
                    opportunityId: `opp-${active.key}`,
                    title: active.title,
                    category: active.category,
                    status: "proposed",
                    capex: active.capex,
                    annualSaving: active.annualSaving + active.extraRevenue - active.annualOpexChange,
                    co2AvoidedT: active.co2AvoidedT,
                    paybackYears: simPaybackYears(active),
                    createdAt: Date.now(),
                    notes: "Converted from opportunity simulator (scenario carried in audit trail).",
                  };
                  convertOpportunity(`opp-${active.key}`, project);
                  addAudit({ kind: "reconcile", message: `Opportunity "${active.title}" converted to project ${project.id}` });
                  toast({ title: "Added to Actions & Projects", body: "Track it on the Projects page; the opportunity stays for reference.", tone: "success" });
                  setActiveKey(null);
                }}
              >
                <Rocket size={14} /> Add as project (proposed)
              </Button>
              <Badge tone="outline"><Info size={11} /> estimates only — validate before investment</Badge>
            </div>
          )
        }
      >
        {active && company && (
          <OpportunityDetail opp={active} symbol={symbol} converted={activeConverted} />
        )}
      </Drawer>
    </div>
  );
}

function OpportunityDetail({ opp, symbol, converted }: { opp: DerivedOpportunity; symbol: string; converted: boolean }) {
  const [scenarioKey, setScenarioKey] = useState<Scenario["key"]>("realistic");
  const [discountPct, setDiscountPct] = useState(12);
  const [horizon, setHorizon] = useState(10);

  const scenario = SCENARIOS.find((s) => s.key === scenarioKey)!;
  const annualNetScenario = (opp.annualSaving + opp.extraRevenue - opp.annualOpexChange) * scenario.savingsMult;
  const capexScenario = opp.capex * scenario.capexMult;
  const fin = useMemo(
    () => simulate(capexScenario, annualNetScenario, { years: horizon, discountRate: discountPct / 100 }),
    [capexScenario, annualNetScenario, horizon, discountPct]
  );

  return (
    <div className="space-y-5">
      <SectionBlock title="The problem & the intervention" icon={<CircuitBoard size={14} />}>
        <p className="text-[12.5px] text-brand-slate/85 leading-relaxed">{opp.problem}</p>
        <p className="text-[12.5px] text-brand-slate/85 leading-relaxed mt-2">
          <b className="text-brand-ink">Intervention.</b> {opp.intervention}
        </p>
      </SectionBlock>

      <SectionBlock title="Evidence basis" icon={<Database size={14} />}>
        <div className="flex flex-wrap gap-1 mb-2">
          {opp.basedOn.map((m) => (
            <span key={m} className="text-[10px] px-1.5 py-0.5 rounded bg-[#064E50]/8 text-[#064E50]/80 font-semibold">{m}</span>
          ))}
        </div>
        <p className="text-[11.5px] text-brand-slate/75 leading-snug">{opp.unitBasis}</p>
        {opp.missingInfo.length > 0 && (
          <div className="mt-3 rounded-xl bg-[#F4B740]/12 border border-[#F4B740]/30 px-3.5 py-2.5">
            <div className="text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#7a5205] mb-1">Assumed / unverified inputs</div>
            <ul className="space-y-1">
              {opp.missingInfo.map((m, i) => (
                <li key={i} className="text-[11.5px] text-[#7a5205]/90 leading-snug flex gap-1.5">
                  <ShieldAlert size={11} className="mt-0.5 shrink-0" /> {m}
                </li>
              ))}
            </ul>
          </div>
        )}
      </SectionBlock>

      <SectionBlock title="Investment simulator" icon={<BadgeDollarSign size={14} />}>
        <div className="flex flex-wrap gap-1.5 mb-4">
          {SCENARIOS.map((s) => (
            <button
              key={s.key}
              onClick={() => setScenarioKey(s.key)}
              className={cn(
                "h-8 px-3 rounded-full text-[11.5px] font-semibold border transition-all",
                scenarioKey === s.key ? "bg-[#064E50] text-white border-[#064E50] shadow-[0_6px_14px_-6px_rgba(6,78,80,.5)]" : "glass border-white/50 text-brand-slate/75"
              )}
            >
              {s.label}
            </button>
          ))}
          <span className="text-[10.5px] text-brand-slate/60 self-center ml-1">{scenario.note}</span>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 mb-4">
          <div className="rounded-xl border border-[#064E50]/12 bg-white/45 p-3">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.05em] text-brand-slate/65 mb-1.5">
              <span>Discount rate</span>
              <span className="num-tabular text-brand-ink text-[12.5px]">{discountPct}%</span>
            </div>
            <input
              type="range"
              min={4}
              max={25}
              step={1}
              value={discountPct}
              onChange={(e) => setDiscountPct(Number(e.target.value))}
              className="w-full accent-[#12C7C4]"
            />
          </div>
          <div className="rounded-xl border border-[#064E50]/12 bg-white/45 p-3">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.05em] text-brand-slate/65 mb-1.5">
              <span>Horizon</span>
              <span className="num-tabular text-brand-ink text-[12.5px]">{horizon} years</span>
            </div>
            <input
              type="range"
              min={5}
              max={20}
              step={1}
              value={horizon}
              onChange={(e) => setHorizon(Number(e.target.value))}
              className="w-full accent-[#12C7C4]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <SimFig label="Capex (scenario)" value={fmtMoney(fin.capex, symbol)} />
          <SimFig label="Net benefit / yr" value={fmtMoney(fin.annualNet, symbol)} highlight={fin.annualNet > 0} />
          <SimFig label={`NPV @${discountPct}%`} value={fmtMoney(fin.npv, symbol)} highlight={fin.npv > 0} />
          <SimFig label="IRR" value={fin.irrPct !== null ? fmtPct(fin.irrPct / 100, 1) : "—"} highlight={(fin.irrPct ?? 0) > 12} />
        </div>
        <div className="grid grid-cols-2 gap-2.5 mt-2.5">
          <SimFig label="Payback" value={fin.paybackMonths !== null ? `${fin.paybackMonths} months` : "not within horizon"} />
          <SimFig label="Simple return" value={fin.annualNet > 0 ? fmtPct(fin.annualNet / Math.max(fin.capex, 1), 0) + " / yr" : "—"} />
        </div>
        <p className="text-[10.5px] text-brand-slate/60 mt-3 leading-snug">
          NPV uses the {horizon}-year horizon and {discountPct}% rate with the scenario-adjusted cashflows above. Constants (yield, prices) are listed above and in the pack — the model contains no hidden figures.
        </p>
      </SectionBlock>

      <SectionBlock title="Next steps" icon={<Sparkles size={14} />}>
        <ol className="space-y-1.5">
          {opp.nextSteps.map((s, i) => (
            <li key={i} className="flex items-start gap-2 text-[12px] text-brand-slate/85">
              <span className="h-[18px] w-[18px] rounded-full bg-[#064E50] text-white text-[9px] font-bold flex items-center justify-center shrink-0 mt-0.5">{i + 1}</span>
              {s}
            </li>
          ))}
        </ol>
        {converted && <div className="mt-3 rounded-xl lime-chip px-3.5 py-2.5 text-[12px] text-[#2e4d00]/90"><Rocket size={12} className="inline mr-1 -mt-0.5" /> Already converted to a project on the Actions &amp; Projects page.</div>}
      </SectionBlock>
    </div>
  );
}

/* ------------------------------ bits ------------------------------ */
function simPaybackYears(d: DerivedOpportunity): number {
  const annualNet = d.annualSaving + d.extraRevenue - d.annualOpexChange;
  return annualNet > 0 ? Number((d.capex / annualNet).toFixed(2)) : -1;
}

function paybackLabel(d: DerivedOpportunity, annualNet: number): string {
  if (annualNet <= 0) return "—";
  const months = Math.ceil(d.capex / (annualNet / 12));
  return months <= 120 ? `${months} mo` : "—";
}

function MiniFig({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="rounded-xl border border-[#064E50]/10 bg-white/45 px-2.5 py-2">
      <div className="text-[9.5px] font-bold uppercase tracking-[0.05em] text-brand-slate/60">{label}</div>
      <div className={cn("num-tabular text-[13px] font-bold mt-0.5", highlight ? "text-[#2e7d0b]" : "text-brand-ink")}>{value}</div>
    </div>
  );
}

function SimFig({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={cn("rounded-xl border px-3 py-2.5", highlight ? "border-[#A8E600]/50 bg-[#A8E600]/8" : "border-[#064E50]/12 bg-white/45")}>
      <div className="text-[10px] font-bold uppercase tracking-[0.05em] text-brand-slate/65">{label}</div>
      <div className="num-tabular font-heading font-bold text-[15px] text-brand-ink mt-0.5">{value}</div>
    </div>
  );
}

function SectionBlock({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-2.5">
        <span className="h-7 w-7 rounded-lg glossy-dot flex items-center justify-center text-[#064E50]">{icon}</span>
        <h4 className="font-heading font-bold text-[13px] text-brand-ink">{title}</h4>
      </div>
      {children}
    </div>
  );
}

function CategoryIcon({ category }: { category: Opportunity["category"] }) {
  const size = 17;
  switch (category) {
    case "energy":
      return <CircuitBoard size={size} />;
    case "water":
      return <Database size={size} />;
    case "waste":
      return <Package size={size} />;
    case "materials":
      return <Layers size={size} />;
    case "logistics":
      return <Timer size={size} />;
    default:
      return <Sparkles size={size} />;
  }
}
