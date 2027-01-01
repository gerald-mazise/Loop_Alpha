"use client";

/*
 * Environmental Performance — deep dive by module:
 * Energy · Water · Waste & circularity · GHG. Each module states its evidence
 * basis and flags illustrative conversion factors next to results.
 * Charts never mix incompatible units on one axis (unit filters instead).
 */
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Beaker,
  Coins,
  Database,
  Droplets,
  Flame,
  FlaskConical,
  Gauge,
  Layers,
  Leaf,
  Recycle,
  ShieldAlert,
  Truck,
  Zap,
} from "lucide-react";
import { PageTitle, Badge, Button, GlassCard, SectionHeader, Stat, EmptyState, MiniQuality, cn } from "@/components/ui/primitives";
import { TrendArea, Bars, Donut, HBars, MiniLegend, CHART } from "@/components/ui/charts";
import { useIntel } from "@/lib/calc/useIntel";
import { useStore } from "@/lib/store";
import { fmtNum, fmtMoney, fmtPct, monthLabel } from "@/lib/format";

const METRIC_CHOICES = [
  { key: "electricity.grid_kwh", label: "Grid electricity", unit: "kWh", color: CHART.turq },
  { key: "fuel.diesel_l", label: "Diesel", unit: "L", color: CHART.amber },
  { key: "fuel.lpg_kg", label: "LPG", unit: "kg", color: CHART.coral },
  { key: "fuel.petrol_l", label: "Petrol", unit: "L", color: CHART.green },
] as const;

export default function PerformancePage() {
  const router = useRouter();
  const company = useStore((s) => s.companies.find((c) => c.id === s.currentCompanyId) ?? null);
  const hydrated = useStore((s) => s.hydrated);
  const demoMode = useStore((s) => s.demoMode);
  const { intel } = useIntel();
  const symbol = company?.currencySymbol ?? "$";

  const [energyMetric, setEnergyMetric] = useState<(typeof METRIC_CHOICES)[number]["key"]>("electricity.grid_kwh");

  useEffect(() => {
    if (hydrated && !company) router.replace("/onboarding?mode=workspace");
  }, [hydrated, company, router]);

  if (!hydrated || !company || !intel) return null;

  const months = intel.months;
  if (!months.length) {
    return (
      <div>
        <PageTitle title="Environmental Performance" />
        <EmptyState
          icon={<Database size={22} />}
          title="No approved data yet"
          body="Performance dashboards build from approved documents. Upload and process your first documents to populate them."
          action={<Button onClick={() => router.push("/app/data")}><Database size={15} /> Open Data &amp; Evidence</Button>}
        />
      </div>
    );
  }

  const activeChoice = METRIC_CHOICES.find((m) => intel.totals[m.key]) ?? METRIC_CHOICES[0];
  const chosenKey = intel.totals[energyMetric] ? energyMetric : activeChoice.key;
  const chosen = METRIC_CHOICES.find((m) => m.key === chosenKey)!;

  const energySeries = months.map((m) => ({ month: m, v: intel.totals[chosenKey]?.byMonth[m] ?? 0 }));
  const waterSeries = months.map((m) => intel.water.byMonth[m] ?? {});
  const wasteSeries = months.map((m) => intel.waste.byMonth[m] ?? {});
  const ghgSeries = months.map((m) => ({ month: m, ghg: intel.ghg.byMonth[m] ?? 0 }));

  const t = (m: string) => intel.totals[m]?.total ?? 0;
  const has = (m: string) => (intel.totals[m]?.total ?? 0) > 0;

  const wasteSlices = [
    { name: "Organics", value: intel.waste.organicT, color: CHART.lime },
    { name: "General (landfill)", value: intel.waste.generalT, color: CHART.slate },
    { name: "Recyclables", value: intel.waste.recyclableT, color: CHART.turq },
    { name: "Sludge", value: intel.waste.sludgeT, color: CHART.teal },
    { name: "Hazardous", value: intel.waste.hazardousT, color: CHART.coral },
  ].filter((d) => d.value > 0);

  const scopeShare = (v: number) => (intel.ghg.total > 0 ? `${((v / intel.ghg.total) * 100).toFixed(0)}%` : "—");

  return (
    <div>
      <PageTitle
        title="Environmental Performance"
        subtitle="Operational detail behind the overview — each module lists its evidence basis and every unverified conversion factor is flagged."
        actions={
          <Badge tone={demoMode ? "amber" : "lime"}>
            <Database size={11} /> {demoMode ? "Demo data — synthetic" : "Approved data"}
          </Badge>
        }
      />

      {/* ------------------------------ energy ------------------------------ */}
      <section id="energy" className="mb-8">
        <SectionHeader
          title="Energy"
          subtitle="Purchased grid power and combustion fuels from bills, invoices, registers and logs."
          icon={<Zap size={17} />}
          className="pb-1"
        />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
          <Stat icon={<Zap size={15} />} label="Grid electricity" value={fmtNum(intel.energy.gridKwh)} unit="kWh" foot={has("electricity.spend") ? "from approved bills" : "consumption basis"} tone="turq" />
          <Stat icon={<Flame size={15} />} label="Diesel" value={fmtNum(t("fuel.diesel_l"))} unit="L" foot={provenanceNote(intel, "fuel.diesel_l")} tone="amber" />
          <Stat icon={<Flame size={15} />} label="LPG" value={fmtNum(t("fuel.lpg_kg"))} unit="kg" foot={has("fuel.lpg_kg") ? "from energy register" : "—"} tone="turq" />
          <Stat icon={<Coins size={15} />} label="Energy spend" value={fmtMoney(intel.financial.energySpend, symbol)} foot="approved bill &amp; invoice amounts" tone="teal" />
        </div>

        <div className="grid lg:grid-cols-3 gap-4">
          <GlassCard className="lg:col-span-2">
            <SectionHeader
              title="Monthly energy profile"
              subtitle="Pick one carrier at a time — different units never share an axis."
              icon={<Gauge size={16} />}
              actions={
                <div className="flex flex-wrap gap-1.5 justify-end">
                  {METRIC_CHOICES.filter((m) => intel.totals[m.key]).map((m) => (
                    <button
                      key={m.key}
                      onClick={() => setEnergyMetric(m.key)}
                      className={cn(
                        "h-7 px-2.5 rounded-full text-[11px] font-semibold border transition-all inline-flex items-center gap-1.5",
                        chosenKey === m.key ? "bg-[#064E50] text-white border-[#064E50]" : "glass border-white/50 text-brand-slate/75"
                      )}
                    >
                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: chosenKey === m.key ? "#7CDED9" : m.color }} />
                      {m.label}
                    </button>
                  ))}
                </div>
              }
            />
            <TrendArea data={energySeries} series={[{ key: "v", name: chosen.label, color: chosen.color, unit: chosen.unit }]} height={246} />
            <div className="text-[11px] text-brand-slate/60 mt-2 flex items-center gap-3 flex-wrap">
              <span className="num-tabular">
                Period total <b className="text-brand-ink">{fmtNum(intel.totals[chosenKey]?.total ?? 0)}</b> {chosen.unit}
              </span>
              {intel.energy.intensityPerT !== null && chosenKey === "electricity.grid_kwh" && (
                <span className="num-tabular">
                  Intensity <b className="text-brand-ink">{fmtNum(intel.energy.intensityPerT, 1)}</b> kWh per tonne of output
                </span>
              )}
            </div>
          </GlassCard>

          <div className="space-y-3">
            {intel.energy.intensityPerT !== null && (
              <MiniQuality
                icon={<Gauge size={14} />}
                label="Energy intensity"
                value={fmtNum(intel.energy.intensityPerT, 1)}
                unit="kWh / t"
                note="Approved kWh ÷ approved production tonnage for the same months."
              />
            )}
            <GlassCard className="!p-4">
              <div className="text-[11px] font-bold uppercase tracking-[0.07em] text-brand-slate/70 mb-2">Emission factors in use</div>
              <ul className="space-y-1.5 text-[11.5px] text-brand-slate/75 leading-snug">
                <li className="flex items-start gap-2">
                  <Dot2 color={CHART.turq} />
                  <span>
                    Grid: <b className="text-brand-ink">{intel.ghg.gridFactorUsed?.kgCO2ePerUnit}</b> kgCO2e/kWh — {intel.ghg.gridFactorUsed?.basis}
                  </span>
                </li>
                {has("fuel.diesel_l") && (
                  <li className="flex items-start gap-2">
                    <Dot2 color={CHART.amber} />
                    <span>Diesel: 2.68 kgCO2e/L (standard combustion factor)</span>
                  </li>
                )}
                {has("fuel.lpg_kg") && (
                  <li className="flex items-start gap-2">
                    <Dot2 color={CHART.coral} />
                    <span>LPG: 1.55 kgCO2e/kg (standard combustion factor)</span>
                  </li>
                )}
              </ul>
            </GlassCard>
          </div>
        </div>
      </section>

      {/* ------------------------------ water ------------------------------ */}
      {(intel.water.municipal > 0 || intel.water.borehole > 0) && (
        <section id="water" className="mb-8">
          <SectionHeader
            title="Water"
            subtitle="Municipal supply from utility bills; borehole abstraction from your abstraction log."
            icon={<Droplets size={17} />}
            className="pb-1"
          />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            <Stat icon={<Droplets size={15} />} label="Total withdrawal" value={fmtNum(intel.water.withdrawal)} unit="m³" foot="municipal + borehole" tone="turq" />
            <Stat icon={<Droplets size={15} />} label="Municipal" value={fmtNum(intel.water.municipal)} unit="m³" foot="utility bills" tone="teal" />
            <Stat icon={<Database size={15} />} label="Borehole" value={fmtNum(intel.water.borehole)} unit="m³" foot="abstraction log" tone="lime" />
            <Stat icon={<ArrowUpRight size={15} />} label="Discharge" value={fmtNum(intel.water.discharge)} unit="m³" foot="effluent meter/log" tone="turq" />
          </div>

          <div className="grid lg:grid-cols-2 gap-4">
            <GlassCard>
              <SectionHeader title="Water balance by month" subtitle="All series in m³ — stacked by source and return flow." icon={<Droplets size={16} />} />
              <TrendArea
                data={waterSeries as unknown as Array<Record<string, number | string>>}
                series={[
                  { key: "municipal", name: "Municipal", color: CHART.turq, unit: "m³" },
                  { key: "borehole", name: "Borehole", color: CHART.teal, unit: "m³" },
                  { key: "discharge", name: "Discharge", color: CHART.lime, line: true, unit: "m³" },
                ]}
                height={238}
              />
            </GlassCard>
            <div className="space-y-3">
              <GlassCard className="!p-4">
                <SectionHeader title="Split of withdrawal" icon={<Layers size={15} />} className="!mb-2.5" />
                <HBars
                  items={[
                    { name: "Municipal supply", value: intel.water.municipal, color: CHART.turq },
                    { name: "Borehole abstraction", value: intel.water.borehole, color: CHART.teal },
                  ].filter((x) => x.value > 0)}
                  formatValue={(n) => fmtNum(n) + " m³"}
                />
              </GlassCard>
              <div className="grid grid-cols-2 gap-3">
                <MiniQuality
                  icon={<Recycle size={14} />}
                  label="Water circularity"
                  value={intel.water.reuseRatio !== null ? fmtPct(intel.water.reuseRatio, 0) : "—"}
                  note="(discharge + recycled) ÷ withdrawal."
                />
                <MiniQuality
                  icon={<Gauge size={14} />}
                  label="Intensity"
                  value={intel.water.intensitySelf !== null ? fmtNum(intel.water.intensitySelf, 1) : "—"}
                  unit="m³ / t"
                  note="Withdrawal per tonne of output."
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ------------------------------ waste ------------------------------ */}
      {intel.waste.totalT > 0 && (
        <section id="waste" className="mb-8">
          <SectionHeader
            title="Waste & circularity"
            subtitle="Stream masses from invoices and internal registers; diversion from offtake receipts."
            icon={<Recycle size={17} />}
            className="pb-1"
          />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            <Stat icon={<Layers size={15} />} label="Streams tracked" value={fmtNum(intel.waste.totalT, 1)} unit="t" foot="all approved records" tone="turq" />
            <Stat icon={<Leaf size={15} />} label="Diverted" value={fmtNum(intel.waste.divertedT, 1)} unit="t" foot="organic offtake receipts" tone="lime" />
            <Stat icon={<Recycle size={15} />} label="Recovery rate" value={intel.waste.recoveryRate !== null ? fmtPct(Math.min(intel.waste.recoveryRate, 1.5), 0) : "—"} foot="diverted ÷ recoverable" tone="lime" />
            <Stat icon={<Coins size={15} />} label="Disposal spend" value={fmtMoney(intel.waste.disposalSpend, symbol)} foot="approved invoices" tone="amber" />
          </div>

          <div className="grid lg:grid-cols-3 gap-4">
            <GlassCard>
              <SectionHeader title="Composition" subtitle="Share of each stream (tonnes)." icon={<FlaskConical size={16} />} />
              <Donut
                data={wasteSlices.map((s) => ({ name: s.name, value: s.value, color: s.color }))}
                height={210}
                center={
                  <div className="text-center">
                    <div className="num-tabular font-heading font-bold text-[17px] text-brand-ink leading-none">{fmtNum(intel.waste.totalT, 0)}</div>
                    <div className="text-[9.5px] font-semibold text-brand-slate/60 uppercase tracking-[0.08em] mt-1">tonnes tracked</div>
                  </div>
                }
              />
              <MiniLegend className="mt-3" items={wasteSlices.map((s) => ({ name: s.name, color: s.color, value: `${fmtNum(s.value, 1)} t` }))} />
            </GlassCard>

            <GlassCard className="lg:col-span-2">
              <SectionHeader title="Streams by month" subtitle="Stacked tonnages per month from the approved registers and invoices." icon={<Truck size={16} />} />
              <TrendArea
                data={wasteSeries as unknown as Array<Record<string, number | string>>}
                series={[
                  { key: "organic", name: "Organics", color: CHART.lime, unit: "t" },
                  { key: "general", name: "General", color: CHART.slate, unit: "t" },
                  { key: "recyclable", name: "Recyclables", color: CHART.turq, unit: "t" },
                  { key: "sludge", name: "Sludge", color: CHART.teal, unit: "t" },
                ]}
                height={238}
              />
            </GlassCard>
          </div>
        </section>
      )}

      {/* ------------------------------ GHG ------------------------------ */}
      <section id="ghg" className="mb-4">
        <SectionHeader
          title="GHG inventory"
          subtitle="GHG Protocol scopes with a full factor-basis audit trail."
          icon={<Leaf size={17} />}
          className="pb-1"
        />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
          <GlassCard className="!p-4">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-[0.07em] text-brand-slate/70">Scope 1</span>
              <Badge tone="teal">{scopeShare(intel.ghg.scope1)}</Badge>
            </div>
            <div className="num-tabular font-heading font-bold text-[22px] text-brand-ink">{fmtNum(intel.ghg.scope1, 1)} <span className="text-[12px] text-brand-slate/60 font-semibold">tCO2e</span></div>
            <p className="text-[10.5px] text-brand-slate/60 mt-1.5 leading-snug">Direct combustion: diesel generators, LPG, fleets.</p>
          </GlassCard>
          <GlassCard className="!p-4">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-[0.07em] text-brand-slate/70">Scope 2</span>
              <Badge tone="turq">{scopeShare(intel.ghg.scope2)}</Badge>
            </div>
            <div className="num-tabular font-heading font-bold text-[22px] text-brand-ink">{fmtNum(intel.ghg.scope2, 1)} <span className="text-[12px] text-brand-slate/60 font-semibold">tCO2e</span></div>
            <p className="text-[10.5px] text-brand-slate/60 mt-1.5 leading-snug">
              Purchased electricity × grid factor ({intel.ghg.gridFactorUsed?.kgCO2ePerUnit} kg/kWh, illustrative).
            </p>
          </GlassCard>
          <GlassCard className="!p-4">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-[0.07em] text-brand-slate/70">Scope 3</span>
              <Badge tone="lime">{scopeShare(intel.ghg.scope3)}</Badge>
            </div>
            <div className="num-tabular font-heading font-bold text-[22px] text-brand-ink">{fmtNum(intel.ghg.scope3, 1)} <span className="text-[12px] text-brand-slate/60 font-semibold">tCO2e</span></div>
            <p className="text-[10.5px] text-brand-slate/60 mt-1.5 leading-snug">Screening estimate: upstream materials, waste, water treatment.</p>
          </GlassCard>
        </div>

        <div className="grid lg:grid-cols-5 gap-4 mb-4">
          <GlassCard className="lg:col-span-2">
            <SectionHeader title="Factor transparency" subtitle="Each category shown with its methodology; illustrative ones flagged." icon={<ShieldAlert size={16} />} />
            <HBars
              items={intel.ghg.byCategory
                .filter((c) => c.tCO2e > 0.01)
                .sort((a, b) => b.tCO2e - a.tCO2e)
                .slice(0, 6)
                .map((c, i) => ({
                  name: `${c.category}${c.basis.startsWith("Illustrative") ? " ●" : ""}`,
                  value: c.tCO2e,
                  color: [CHART.turq, CHART.teal, CHART.lime, CHART.amber, CHART.coral, CHART.green][i % 6],
                  note: c.basis,
                }))}
              formatValue={(n) => fmtNum(n, 1) + " t"}
            />
            <div className="text-[10.5px] text-brand-slate/55 mt-3 flex items-center gap-2">
              <Beaker size={12} /> ● = illustrative screening factor — replace with verified data when available.
            </div>
          </GlassCard>

          <GlassCard className="lg:col-span-3">
            <SectionHeader title="Emissions per month" subtitle="Total tCO2e per month, reconciled data only." icon={<FlaskConical size={16} />} />
            <TrendArea data={ghgSeries} series={[{ key: "ghg", name: "Emissions", color: CHART.teal, unit: "t" }]} height={252} />
            {intel.ghg.intensityPerT !== null && (
              <div className="text-[11.5px] text-brand-slate/65 mt-2 num-tabular">
                Footprint intensity: <b className="text-brand-ink">{fmtNum(intel.ghg.intensityPerT, 1)}</b> tCO2e per tonne of output.
              </div>
            )}
          </GlassCard>
        </div>

        <GlassCard className="!p-4">
          <div className="flex items-start gap-2.5">
            <ShieldAlert size={15} className="text-[#F4B740] mt-0.5 shrink-0" />
            <div className="text-[12px] leading-snug text-brand-slate/80">
              <b className="text-brand-ink">Honesty note.</b> Scope 1 and 2 use standard published combustion factors. Scope 3 and grid factors in this prototype are{" "}
              <b>illustrative placeholders</b> for demonstration — they are clearly flagged everywhere they appear and should be replaced with verified, market-specific factors before any reporting use. Figures marked{" "}
              <Badge tone="outline" className="!h-[16px] !text-[9px] !px-1.5">
                estimated
              </Badge>{" "}
              (e.g. the demo fleet allowance) have no source document and can be removed in Data &amp; Evidence.
            </div>
          </div>
        </GlassCard>
      </section>
    </div>
  );
}

function provenanceNote(intel: NonNullable<ReturnType<typeof useIntel>["intel"]>, metric: string): string {
  const t = intel.totals[metric];
  if (!t) return "—";
  const records = t.count;
  return `from ${records} approved record${records === 1 ? "" : "s"}`;
}

function Dot2({ color }: { color: string }) {
  return <span className="mt-1.5 h-2 w-2 rounded-full shrink-0" style={{ background: color, boxShadow: `0 0 0 3px ${color}22` }} />;
}
