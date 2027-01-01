"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Beaker,
  Building2,
  Coins,
  Database,
  Droplets,
  Factory,
  FlaskConical,
  Layers,
  Leaf,
  Recycle,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
  Zap,
} from "lucide-react";
import { PageTitle, Badge, Button, GlassCard, Progress, SectionHeader, Stat, EmptyState, MiniQuality, Dot } from "@/components/ui/primitives";
import { TrendArea, Bars, Donut, HBars, MiniLegend, CHART } from "@/components/ui/charts";
import { useIntel } from "@/lib/calc/useIntel";
import { useStore, useCompanyDocs, useCompanyInstruments, useCompanyScreening } from "@/lib/store";
import { INDUSTRIES } from "@/lib/industries";
import { buildReconciliation } from "@/lib/reconciliation";
import { deriveInsights, type Insight } from "@/lib/calc/insights";
import { ensureInsightTasks } from "@/lib/calc/queue";
import { fmtNum, fmtMoney, fmtPct, monthLabel } from "@/lib/format";

export default function OverviewPage() {
  const router = useRouter();
  const company = useStore((s) => s.companies.find((c) => c.id === s.currentCompanyId) ?? null);
  const hydrated = useStore((s) => s.hydrated);
  const demoMode = useStore((s) => s.demoMode);
  const allRecords = useStore((s) => s.records);
  const docs = useCompanyDocs();
  const reconResolutions = useStore((s) => s.reconResolutions);
  const { intel } = useIntel();
  const symbol = company?.currencySymbol ?? "$";

  useEffect(() => {
    if (hydrated && !company) router.replace("/onboarding?mode=workspace");
  }, [hydrated, company, router]);

  /* ------------ reconciliation health (banner counts open decisions) ----------- */
  const openRecon = useMemo(() => {
    if (!company) return { count: 0, critical: 0 };
    const checks = buildReconciliation(company.id, { docs, records: allRecords, reconResolutions });
    const open = checks.filter((c) => c.status !== "resolved" && c.status !== "match" && c.status !== "info");
    return { count: open.length, critical: open.filter((c) => c.severity === "critical").length };
  }, [company, docs, allRecords, reconResolutions]);

  /* ------------ provenance mix (approved records by evidence kind) ------------ */
  const provenance = useMemo(() => {
    const list = company ? allRecords.filter((r) => r.companyId === company.id && r.status === "approved") : [];
    const count: { measured: number; extracted: number; estimated: number } = { measured: 0, extracted: 0, estimated: 0 };
    for (const r of list) count[r.evidence] = (count[r.evidence] ?? 0) + 1;
    return { total: list.length, ...count };
  }, [company, allRecords]);

  /* ------------ document coverage ------------ */
  const coverage = useMemo(() => {
    if (!company) return undefined;
    const reqs = INDUSTRIES[company.industryId].requirements;
    const byReq = new Set(docs.filter((d) => d.status === "approved").map((d) => d.requirementId));
    const required = reqs.filter((r) => r.mandatory === "required");
    const requiredDone = required.filter((r) => byReq.has(r.id));
    const allDone = reqs.filter((r) => byReq.has(r.id));
    const missingRequired = required.filter((r) => !byReq.has(r.id));
    return {
      total: reqs.length,
      done: allDone.length,
      requiredTotal: required.length,
      requiredDone: requiredDone.length,
      missingRequired: missingRequired.slice(0, 4),
      missingCount: missingRequired.length,
      pct: required.length ? requiredDone.length / required.length : 1,
    };
  }, [company, docs]);

  /* ------------ decision intelligence (derives + materialises the queue) ------------ */
  const instruments = useCompanyInstruments();
  const screening = useCompanyScreening();
  const insights = useMemo(() => {
    if (!company || !intel) return [] as Insight[];
    const financedT = intel.ghg.byCatRows.find((r) => r.cat === 15)?.tCO2e ?? 0;
    return deriveInsights(company, intel, { instruments, screening, financedT });
  }, [company, intel, instruments, screening]);

  /* Queue materialisation — idempotent on sourceRef, so re-deriving never spams. */
  useEffect(() => {
    if (!company) return;
    ensureInsightTasks(company.id, insights);
  }, [company, insights]);

  if (!hydrated || !company || !intel) return null;

  const months = intel.months;
  const anyData = months.length > 0;

  const ghgSeries = months.map((m) => ({ month: m, ghg: intel.ghg.byMonth[m] ?? 0 }));
  const energySeries = months.map((m) => ({ month: m, gridKwh: intel.totals["electricity.grid_kwh"]?.byMonth[m] ?? 0 }));
  const scopeData = [
    { name: "Scope 1 — fuels", value: intel.ghg.scope1, color: CHART.teal },
    { name: "Scope 2 — electricity", value: intel.ghg.scope2, color: CHART.turq },
    { name: "Scope 3 — value chain", value: intel.ghg.scope3, color: CHART.lime },
  ].filter((d) => d.value > 0);

  const ghgDelta = moMPct(months, (m) => intel.ghg.byMonth[m] ?? 0);
  const energyDelta = moMPct(months, (m) => intel.totals["electricity.grid_kwh"]?.byMonth[m] ?? 0);

  return (
    <div>
      <PageTitle
        title="Overview"
        subtitle={`Your ${INDUSTRIES[company.industryId].name.toLowerCase()} sustainability picture — built exclusively from documents you uploaded and approved.`}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <Badge tone={demoMode ? "amber" : "lime"} title={demoMode ? "Quick-demo workspace: all figures are clearly-labelled synthetic data" : undefined}>
              <Database size={11} /> {demoMode ? "Demo data — synthetic" : "Approved data"}
            </Badge>
            <Badge tone="outline">
              <Building2 size={11} /> {company.name}
            </Badge>
            <Badge tone="outline">
              <Sparkles size={11} /> {monthLabel(company.periodStart.slice(0, 7))} – {monthLabel(company.periodEnd.slice(0, 7))}
            </Badge>
          </div>
        }
      />

      {/* reconciliation banner */}
      {openRecon.count > 0 && (
        <Link href="/app/reconciliation" className="block mb-6 group">
          <div className="amber-chip rounded-2xl p-4 flex items-center gap-3 transition-all group-hover:-translate-y-0.5 group-hover:shadow-card">
            <span className="h-9 w-9 rounded-xl bg-[#F4B740]/25 flex items-center justify-center text-[#8a5d00] shrink-0">
              <AlertTriangle size={16} />
            </span>
            <div className="min-w-0">
              <div className="font-heading font-semibold text-[13.5px] text-[#7a5205]">
                {openRecon.critical > 0
                  ? `${openRecon.critical} critical cross-document mismatch${openRecon.critical === 1 ? "" : "es"} need a decision`
                  : `${openRecon.count} cross-document check${openRecon.count === 1 ? "" : "s"} need a decision`}
              </div>
              <div className="text-[11.5px] text-[#7a5205]/80 leading-snug">
                Two document types report conflicting figures. Resolve them so dashboards count each unit exactly once.
              </div>
            </div>
            <div className="ml-auto flex items-center gap-2 shrink-0">
              <Badge tone="amber">{openRecon.count} open</Badge>
              <ArrowRight size={16} className="text-[#7a5205] group-hover:translate-x-0.5 transition-transform" />
            </div>
          </div>
        </Link>
      )}

      {!anyData ? (
        <EmptyState
          icon={<Database size={22} />}
          title="No approved data yet"
          body="Every number on this page builds from documents you upload, review and approve. Start with a bill or a register — charts appear as soon as the first document is approved."
          action={
            <Button onClick={() => router.push("/app/data")}>
              <Database size={15} /> Go to Data & Evidence
            </Button>
          }
        />
      ) : (
        <>
          {/* headline metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 mb-6">
            <Stat
              icon={<Factory size={15} />}
              label="Scope 1 + 2"
              value={fmtNum(intel.ghg.scope1 + intel.ghg.scope2, 1)}
              unit="tCO2e"
              tone="teal"
              foot="fuels + purchased power"
            />
            <Stat
              icon={<Leaf size={15} />}
              label="Total footprint"
              value={fmtNum(intel.ghg.total, 1)}
              unit="tCO2e"
              delta={ghgDelta !== null ? `${ghgDelta > 0 ? "+" : ""}${fmtNum(ghgDelta, 0)}% MoM` : undefined}
              deltaGood={ghgDelta !== null ? ghgDelta <= 0 : undefined}
              foot={intel.ghg.intensityPerT ? `${intel.ghg.intensityPerT.toFixed(1)} t per tonne output` : "all scopes, screening"}
              tone="lime"
            />
            <Stat
              icon={<Zap size={15} />}
              label="Grid electricity"
              value={fmtNum(intel.energy.gridKwh)}
              unit="kWh"
              delta={energyDelta !== null ? `${energyDelta > 0 ? "+" : ""}${fmtNum(energyDelta, 0)}% MoM` : undefined}
              deltaGood={energyDelta !== null ? energyDelta <= 0 : undefined}
              foot={`factor ${intel.ghg.gridFactorUsed?.kgCO2ePerUnit ?? "—"} kg/kWh · illustrative`}
              tone="turq"
            />
            <Stat
              icon={<Droplets size={15} />}
              label="Water withdrawal"
              value={fmtNum(intel.water.withdrawal)}
              unit="m³"
              foot={intel.water.intensitySelf ? `${intel.water.intensitySelf.toFixed(1)} m³ per tonne output` : "municipal + borehole"}
              tone="turq"
            />
            <Stat
              icon={<Recycle size={15} />}
              label="Waste diverted"
              value={intel.waste.recoveryRate !== null ? fmtPct(Math.min(intel.waste.recoveryRate, 1.5), 0) : "—"}
              foot={`${fmtNum(intel.waste.divertedT, 1)} t organics recovered`}
              tone="lime"
            />
            <Stat
              icon={<Coins size={15} />}
              label="Energy spend"
              value={fmtMoney(intel.financial.energySpend, symbol)}
              foot="tracked via bills & invoices"
              tone="amber"
            />
          </div>

          {/* GHG scopes + monthly emissions */}
          <div className="grid lg:grid-cols-5 gap-4 mb-6">
            <GlassCard className="lg:col-span-2">
              <SectionHeader
                title="Emissions by scope"
                subtitle="GHG Protocol scopes — every factor's basis is stated; unverified ones flagged."
                icon={<Layers size={16} />}
              />
              <div className="flex items-start gap-4">
                <div className="w-[46%] shrink-0">
                  <Donut
                    data={scopeData}
                    height={190}
                    center={
                      <div className="text-center">
                        <div className="num-tabular font-heading font-bold text-[19px] text-brand-ink leading-none">{fmtNum(intel.ghg.total, 0)}</div>
                        <div className="text-[10px] font-semibold text-brand-slate/60 uppercase tracking-[0.08em] mt-1">tCO2e total</div>
                      </div>
                    }
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <MiniLegend
                    className="mb-3"
                    items={scopeData.map((d) => ({ name: d.name, color: d.color, value: `${fmtNum(d.value, 1)} t` }))}
                  />
                  {intel.ghg.gridFactorUsed && (
                    <div className="rounded-xl bg-[#064E50]/6 px-3 py-2 text-[10.5px] leading-snug text-brand-slate/75">
                      <span className="font-semibold text-brand-deep">Electricity factor:</span> {intel.ghg.gridFactorUsed.kgCO2ePerUnit} kgCO2e/kWh ·{" "}
                      {intel.ghg.gridFactorUsed.basis}
                    </div>
                  )}
                </div>
              </div>
            </GlassCard>

            <GlassCard className="lg:col-span-3">
              <SectionHeader
                title="Monthly emissions trend"
                subtitle="Scope 1 + 2 + screening-level Scope 3 per calendar month (tCO2e)."
                icon={<FlaskConical size={16} />}
              />
              <TrendArea data={ghgSeries} series={[{ key: "ghg", name: "Emissions", color: CHART.turq, unit: "t" }]} height={244} />
            </GlassCard>
          </div>

          {/* decision intelligence — evidence → decision cards */}
          <div className="mb-6">
            <div className="flex items-start justify-between gap-4 mb-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="mt-0.5 h-9 w-9 rounded-xl glossy-dot flex items-center justify-center text-[#064E50] shrink-0">
                  <Layers size={16} />
                </div>
                <div className="min-w-0">
                  <h3 className="font-heading font-semibold text-[16.5px] leading-snug text-brand-ink">What the numbers say — decision layer</h3>
                  <p className="text-[12.5px] text-brand-slate/75 mt-0.5 leading-snug">
                    Derived from your approved evidence. Every insight shows its computation chain, the financial & carbon stake, and can be assigned for tracked action.
                  </p>
                </div>
              </div>
              <Badge tone="turq">{insights.length} live</Badge>
            </div>
            {insights.length === 0 ? (
              <div className="glass rounded-2xl p-4 text-[12px] text-brand-slate/70">
                No derivations yet from the current evidence base — the insight engine activates on approved activity patterns.
              </div>
            ) : (
              <div className="grid gap-3">
                {insights.map((ins) => (
                  <InsightCard
                    key={ins.id}
                    ins={ins}
                    onAssign={() => router.push("/app/people")}
                  />
                ))}
              </div>
            )}
          </div>

          {/* electricity + category breakdown */}
          <div className="grid lg:grid-cols-2 gap-4 mb-6">
            <GlassCard>
              <SectionHeader
                title="Grid electricity by month"
                subtitle={intel.energy.intensityPerT ? `${fmtNum(intel.energy.intensityPerT, 1)} kWh per tonne of finished product` : "kWh billed per month"}
                icon={<Zap size={16} />}
              />
              <Bars data={energySeries} yKey="gridKwh" color={CHART.turq} unit="kWh" name="Grid kWh" height={228} />
            </GlassCard>

            <GlassCard>
              <SectionHeader
                title="Where emissions come from"
                subtitle="Top categories incl. screening-level Scope 3. Unverified factors marked illustrative."
                icon={<FlaskConical size={16} />}
              />
              <HBars
                items={intel.ghg.byCategory
                  .filter((c) => c.tCO2e > 0.01)
                  .sort((a, b) => b.tCO2e - a.tCO2e)
                  .slice(0, 5)
                  .map((c, i) => ({
                    name: c.category,
                    value: c.tCO2e,
                    color: [CHART.turq, CHART.teal, CHART.lime, CHART.amber, CHART.coral][i % 5],
                    note: (c.basis.startsWith("Illustrative") ? "" : "") + c.basis,
                  }))}
                formatValue={(n) => fmtNum(n, 1) + " t"}
              />
            </GlassCard>
          </div>

          {/* quality row */}
          <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-3 mb-6">
            <MiniQuality
              icon={<Zap size={14} />}
              label="Energy intensity"
              value={intel.energy.intensityPerT !== null ? fmtNum(intel.energy.intensityPerT, 1) : "—"}
              unit="kWh / t output"
              note="Approved grid kWh ÷ approved production tonnage."
            />
            <MiniQuality
              icon={<Droplets size={14} />}
              label="Water circularity"
              value={intel.water.reuseRatio !== null ? fmtPct(intel.water.reuseRatio, 0) : "—"}
              note="Discharge + recycled share of total withdrawal (m³)."
            />
            <MiniQuality
              icon={<BarChart3 size={14} />}
              label="Material efficiency"
              value={intel.materials.materialEfficiency !== null ? fmtPct(intel.materials.materialEfficiency, 0) : "—"}
              note={
                intel.materials.rejectRate !== null
                  ? `Reject rate ${fmtPct(intel.materials.rejectRate, 1)} from the production report.`
                  : "Finished output vs. material inputs (t)."
              }
            />
            <MiniQuality
              icon={<Beaker size={14} />}
              label="Data provenance"
              value={provenance.total ? fmtPct((provenance.measured + provenance.extracted) / provenance.total, 0) : "0%"}
              note={`${provenance.measured + provenance.extracted} measured/extracted · ${provenance.estimated} estimated records.`}
            />
          </div>
        </>
      )}

      {/* coverage — always shown */}
      {coverage && (
        <div className="grid lg:grid-cols-3 gap-4 mb-6">
          <GlassCard className="lg:col-span-2">
            <SectionHeader
              title="Evidence completeness"
              subtitle="How much of this industry's expected document set is approved. You approve documents in Data & Evidence after reviewing extracted figures."
              icon={<ShieldCheck size={16} />}
              actions={
                <Button variant="glass" size="sm" onClick={() => router.push("/app/data")}>
                  <Database size={13} /> Open Data & Evidence
                </Button>
              }
            />
            <div className="flex items-start gap-5 mb-4">
              <div className="flex-1">
                <div className="flex items-baseline justify-between mb-1.5">
                  <span className="text-[12px] font-semibold text-brand-slate/80">Required documents</span>
                  <span className="num-tabular text-[12.5px] font-bold text-brand-ink">
                    {coverage.requiredDone}/{coverage.requiredTotal}
                  </span>
                </div>
                <Progress value={coverage.pct * 100} tone={coverage.pct >= 1 ? "lime" : "turq"} />
              </div>
              <div className="w-px self-stretch bg-[#064E50]/10 shrink-0" />
              <div className="flex-1">
                <div className="flex items-baseline justify-between mb-1.5">
                  <span className="text-[12px] font-semibold text-brand-slate/80">Full checklist</span>
                  <span className="num-tabular text-[12.5px] font-bold text-brand-ink">
                    {coverage.done}/{coverage.total}
                  </span>
                </div>
                <Progress value={(coverage.done / Math.max(coverage.total, 1)) * 100} tone="lime" />
              </div>
            </div>
            {coverage.missingRequired.length > 0 ? (
              <div className="rounded-xl bg-[#F4B740]/12 border border-[#F4B740]/30 px-3.5 py-2.5">
                <div className="text-[11px] font-bold text-[#7a5205] uppercase tracking-[0.05em] mb-1">
                  Missing required evidence ({coverage.missingCount === 4 ? `${coverage.missingCount}+` : coverage.missingCount})
                </div>
                <div className="text-[12px] text-[#7a5205]/85">{coverage.missingRequired.map((r) => r.short).join(" · ")}</div>
              </div>
            ) : (
              <div className="rounded-xl lime-chip px-3.5 py-2.5 text-[12px] text-[#2e4d00]/90 flex items-center gap-2">
                <ShieldCheck size={13} /> All required evidence approved — every dashboard is fully sourced.
              </div>
            )}
          </GlassCard>

          <GlassCard>
            <SectionHeader title="How these numbers work" icon={<Sparkles size={16} />} />
            <ul className="space-y-3 text-[12px] leading-snug text-brand-slate/80">
              <li className="flex gap-2">
                <Dot color="#38B84A" />
                <span>
                  Documents are parsed on-device; <b>you approve every record</b> before it is counted. Nothing is counted silently.
                </span>
              </li>
              <li className="flex gap-2">
                <Dot color="#12C7C4" />
                <span>
                  Conversion factors are shown next to results. Unverified factors are marked{" "}
                  <Badge tone="outline" className="!h-[16px] !text-[9px] !px-1.5">
                    illustrative
                  </Badge>{" "}
                  — replace them with your own at any time.
                </span>
              </li>
              <li className="flex gap-2">
                <Dot color="#F4B740" />
                <span>
                  Cross-document conflicts surface in reconciliation instead of being silently averaged. Missing figures stay missing — nothing is invented.
                </span>
              </li>
            </ul>
          </GlassCard>
        </div>
      )}
    </div>
  );
}

/**
 * Insight card — the architecture made visible:
 * Business Evidence (numbers) → Validated Intelligence (chain) →
 * Decision (stake) → People (assignment) → Action (the work) → Outcome (tracked task).
 */
function InsightCard({ ins, onAssign }: { ins: Insight; onAssign: () => void }) {
  const tone = ins.severity === 1 ? "coral" : ins.severity === 2 ? "amber" : "outline";
  const accent = ins.severity === 1 ? "#F07867" : ins.severity === 2 ? "#F4B740" : "#5c7a7c";
  return (
    <div className="glass rounded-2xl p-4" style={{ borderColor: `${accent}55` }}>
      <div className="flex items-center gap-2 flex-wrap mb-2">
        <Badge tone={tone}>P{ins.severity} · {ins.id}</Badge>
        <Badge tone="outline">{ins.layerLabel}</Badge>
        {ins.opportunityKey && <Badge tone="lime">opportunity: {ins.opportunityKey}</Badge>}
      </div>
      <div className="text-[14px] font-heading font-semibold text-brand-ink">{ins.title}</div>
      <div className="mt-1.5 text-[12.5px] text-brand-ink font-semibold flex gap-2">
        <Target size={14} className="mt-0.5 shrink-0 text-brand-slate/60" />
        <span className="font-normal text-brand-slate/85">{ins.evidence}</span>
      </div>
      <ul className="mt-2 space-y-1">
        {ins.explain.map((x, i) => (
          <li key={i} className="text-[11.5px] text-brand-slate/70 flex gap-1.5 leading-snug">
            <span className="text-brand-slate/40">{i + 1}.</span> {x}
          </li>
        ))}
      </ul>
      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1">
        {ins.costNote && (
          <div className="text-[11.5px] text-[#7a5205]"><b>Financial stake:</b> {ins.costNote} <Coins size={11} className="inline ml-0.5 opacity-60" /></div>
        )}
        {ins.co2eNote && (
          <div className="text-[11.5px] text-[#04595b]"><b>Carbon stake:</b> {ins.co2eNote}</div>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button size="sm" variant="primary" onClick={() => window.open(ins.task.href, "_self")}>
          Do the work <ArrowRight size={12} />
        </Button>
        <Button size="sm" variant="glass" onClick={onAssign}>
          <Users size={13} /> Assign / track — {ins.task.title}
        </Button>
      </div>
    </div>
  );
}

/** Month-over-month % change of the last two months with data (null if <2). */
function moMPct(months: string[], pick: (m: string) => number): number | null {
  const vals = months.map((m) => pick(m)).filter((v) => isFinite(v) && v > 0);
  if (vals.length < 2) return null;
  const prev = vals[vals.length - 2];
  const last = vals[vals.length - 1];
  if (prev <= 0) return null;
  return ((last - prev) / prev) * 100;
}
