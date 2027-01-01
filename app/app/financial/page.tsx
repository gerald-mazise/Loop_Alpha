"use client";

/*
 * Financial Intelligence — spend derived from approved invoices/bills only.
 * No invented savings: any "ambiguity" numbers come from measured document
 * deltas × the recorded tariff, and link straight to reconciliation.
 */
import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Coins,
  CreditCard,
  Database,
  Droplets,
  FileSpreadsheet,
  PieChart,
  Receipt,
  Recycle,
  TrendingDown,
  Wallet,
  Zap,
} from "lucide-react";
import { PageTitle, Badge, Button, GlassCard, SectionHeader, Stat, EmptyState, MiniQuality, Dot } from "@/components/ui/primitives";
import { TrendArea, HBars, CHART } from "@/components/ui/charts";
import { useIntel } from "@/lib/calc/useIntel";
import { useStore, useCompanyDocs } from "@/lib/store";
import { buildReconciliation } from "@/lib/reconciliation";
import type { ReconciliationCheck } from "@/lib/domain";
import { fmtNum, fmtMoney, fmtPct, monthLabel } from "@/lib/format";

export default function FinancialPage() {
  const router = useRouter();
  const company = useStore((s) => s.companies.find((c) => c.id === s.currentCompanyId) ?? null);
  const hydrated = useStore((s) => s.hydrated);
  const demoMode = useStore((s) => s.demoMode);
  const allRecords = useStore((s) => s.records);
  const docs = useCompanyDocs();
  const reconResolutions = useStore((s) => s.reconResolutions);
  const { intel } = useIntel();

  useEffect(() => {
    if (hydrated && !company) router.replace("/onboarding?mode=workspace");
  }, [hydrated, company, router]);

  /* Measured bill-vs-register deltas priced at the recorded tariff —
     purely descriptive ambiguity, never promised savings (link to recon). */
  const ambiguities = useMemo(() => {
    if (!company) return [];
    return buildReconciliation(company.id, { docs, records: allRecords, reconResolutions })
      .filter((c) => c.status === "mismatch" && !!c.month && c.kind !== "duplicate")
      .map((c) => {
        const metric = metricOfCheckId(c.id);
        const tariffPerUnit = metric === "electricity.grid_kwh" ? (company.currency === "KES" ? 15.4 : 0.17) : null;
        const leftNum = numberFrom(c.leftValue);
        const rightNum = numberFrom(c.rightValue);
        if (leftNum === null || rightNum === null || tariffPerUnit === null) return null;
        const deltaVal = Math.abs(leftNum - rightNum) * tariffPerUnit;
        return { check: c, deltaVal, pct: (c.deltaPct ?? 0) * 100 };
      })
      .filter((x): x is { check: ReconciliationCheck; deltaVal: number; pct: number } => !!x)
      .sort((a, b) => b.deltaVal - a.deltaVal)
      .slice(0, 4);
  }, [company, docs, allRecords, reconResolutions]);

  if (!hydrated || !company || !intel) return null;
  const symbol = company.currencySymbol ?? "$";
  const months = intel.months;
  if (!months.length) {
    return (
      <div>
        <PageTitle title="Financial Intelligence" />
        <EmptyState
          icon={<Wallet size={22} />}
          title="No approved data yet"
          body="Financial intelligence builds from approved bills and invoices. Upload documents to populate this page."
          action={<Button onClick={() => router.push("/app/data")}><Database size={15} /> Open Data &amp; Evidence</Button>}
        />
      </div>
    );
  }

  const spendSeries = months.map((m) => ({
    month: m,
    energy: intel.totals["electricity.spend"]?.byMonth[m] ?? intel.totals["electricity.grid_kwh"]?.byMonth[m] ?? 0,
    water: intel.totals["water.spend"]?.byMonth[m] ?? intel.totals["water.municipal_m3"]?.byMonth[m] ?? 0,
    waste: intel.totals["waste.disposal_spend"]?.byMonth[m] ?? 0,
  }));
  const procurementSeries = months.map((m) => ({ month: m, procurement: intel.totals["spend.procurement"]?.byMonth[m] ?? 0 }));

  const tracked = intel.financial.totalTrackedSpend;
  const costPerT = intel.materials.outputT > 0 ? tracked / intel.materials.outputT : null;
  const disposalPerT = intel.waste.totalT > 0 ? intel.waste.disposalSpend / intel.waste.totalT : null;
  const tariff = company.currency === "KES" ? 15.4 : 0.17;
  const hasDirectSpendMetrics = (intel.totals["electricity.spend"]?.total ?? 0) > 0;

  return (
    <div>
      <PageTitle
        title="Financial Intelligence"
        subtitle="Every figure traces to approved bills, invoices and purchase records. Loop Alpha prices resource flows and exposes document ambiguity — it never forecasts savings you haven't measured."
        actions={<Badge tone={demoMode ? "amber" : "lime"}><Database size={11} /> {demoMode ? "Demo data — synthetic" : "Approved data"}</Badge>}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <Stat icon={<Zap size={15} />} label="Energy spend" value={fmtMoney(intel.financial.energySpend, symbol)} foot="bills, invoices & records" tone="amber" />
        <Stat icon={<Droplets size={15} />} label="Water spend" value={fmtMoney(intel.financial.waterSpend, symbol)} foot="utility bills" tone="turq" />
        <Stat icon={<Recycle size={15} />} label="Waste disposal" value={fmtMoney(intel.financial.wasteSpend, symbol)} foot="waste invoices" tone="lime" />
        <Stat icon={<Coins size={15} />} label="Tracked spend" value={fmtMoney(tracked, symbol)} foot="energy + water + waste" tone="teal" />
      </div>

      <div className="grid lg:grid-cols-2 gap-4 mb-6">
        <GlassCard>
          <SectionHeader
            title="Utility spend by month"
            subtitle={hasDirectSpendMetrics ? "Energy/water series use amounts recorded on the approved bills." : "Energy/water series are derived from consumption × assumed tariff (flagged below)."}
            icon={<Receipt size={16} />}
          />
          <TrendArea
            data={spendSeries as unknown as Array<Record<string, number | string>>}
            series={[
              { key: "energy", name: "Energy", color: CHART.amber },
              { key: "water", name: "Water", color: CHART.turq },
              { key: "waste", name: "Waste", color: CHART.lime },
            ]}
            height={252}
          />
          {!hasDirectSpendMetrics && (
            <div className="rounded-xl bg-[#F4B740]/12 border border-[#F4B740]/30 px-3.5 py-2.5 mt-2 text-[11.5px] text-[#7a5205]/90 flex items-start gap-2">
              <AlertTriangle size={13} className="mt-0.5 shrink-0" />
              <span>
                No explicit electricity-spend records approved yet — the chart prices kWh at an <b>assumed</b> {symbol}
                {fmtNum(tariff, 2)}/kWh. Upload the actual bills to replace this assumption.
              </span>
            </div>
          )}
        </GlassCard>

        {intel.supply.procurementSpend > 0 ? (
          <GlassCard>
            <SectionHeader title="Procurement by month" subtitle=" Material and packaging purchases recorded on supplier invoices." icon={<CreditCard size={16} />} />
            <TrendArea data={procurementSeries as unknown as Array<Record<string, number | string>>} series={[{ key: "procurement", name: "Procurement", color: CHART.teal }]} height={252} />
          </GlassCard>
        ) : (
          <GlassCard>
            <SectionHeader title="Where the money goes" subtitle="Split of tracked spend across resource streams." icon={<PieChart size={16} />} />
            <HBars
              items={[
                { name: "Energy (grid, fuels)", value: intel.financial.energySpend, color: CHART.amber },
                { name: "Water & effluent", value: intel.financial.waterSpend, color: CHART.turq },
                { name: "Waste disposal", value: intel.financial.wasteSpend, color: CHART.lime },
              ].filter((x) => x.value > 0)}
              formatValue={(n) => fmtMoney(n, symbol)}
            />
            <div className="text-[11px] text-brand-slate/60 mt-3">
              <Dot color="#A8E600" /> Procurement invoices approved will appear here as a third stream.
            </div>
          </GlassCard>
        )}
      </div>

      {/* unit economics */}
      <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-3 mb-6">
        <MiniQuality
          icon={<Zap size={14} />}
          label="Effective tariff"
          value={
            intel.energy.gridKwh > 0 && intel.financial.energySpend > 0
              ? `${symbol}${(intel.financial.energySpend / intel.energy.gridKwh).toFixed(2)}`
              : symbol + fmtNum(tariff, 2)
          }
          unit="per kWh"
          note="Energy spend ÷ metered kWh across the period."
        />
        <MiniQuality
          icon={<TrendingDown size={14} />}
          label="Tracked cost intensity"
          value={costPerT !== null ? fmtMoney(costPerT, symbol) : "—"}
          unit="per tonne"
          note="Tracked spend ÷ approved output tonnage."
        />
        <MiniQuality
          icon={<Recycle size={14} />}
          label="Disposal cost"
          value={disposalPerT !== null ? fmtMoney(disposalPerT, symbol) : "—"}
          unit="per tonne"
          note="Disposal spend ÷ tracked waste tonnage."
        />
        <MiniQuality
          icon={<Coins size={14} />}
          label="Procurement share"
          value={intel.supply.procurementSpend > 0 ? fmtPct(intel.supply.procurementSpend / Math.max(tracked + intel.supply.procurementSpend, 1e-9), 0) : "—"}
          note="Share of tracked outgoings in materials."
        />
      </div>

      {/* ambiguity → link to reconciliation */}
      {ambiguities.length > 0 && (
        <GlassCard>
          <SectionHeader
            title="Document ambiguity with a price tag"
            subtitle="Unresolved cross-document gaps, valued at the recorded tariff. Resolve the checks to remove the ambiguity — Loop Alpha does not assume any direction."
            icon={<FileSpreadsheet size={16} />}
            actions={
              <Button variant="glass" size="sm" onClick={() => router.push("/app/reconciliation")}>
                Open Reconciliation <ArrowRight size={13} />
              </Button>
            }
          />
          <div className="space-y-2">
            {ambiguities.map(({ check, deltaVal, pct }) => (
              <div key={check.id} className="flex items-center gap-3 rounded-xl border border-[#F4B740]/35 bg-[#F4B740]/10 px-3.5 py-2.5">
                <AlertTriangle size={14} className="text-[#8a5d00] shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-[12.5px] font-semibold text-brand-ink truncate">{check.title}</div>
                  <div className="text-[11px] text-brand-slate/70">
                    Sources {fmtPct(pct / 100, 1)} apart in {check.month ? monthLabel(check.month) : "the period"} — the ambiguous quantity is worth about{" "}
                    <b className="text-brand-ink">{fmtMoney(deltaVal, symbol)}</b> at the tariff in the bills.
                  </div>
                </div>
                <Badge tone="amber">{fmtPct(pct / 100, 1)}</Badge>
              </div>
            ))}
          </div>
        </GlassCard>
      )}
    </div>
  );
}

/** "17,200 kWh" / "172.20 t" → 17200 (null when unparseable). */
function numberFrom(display: string): number | null {
  const m = display.replace(/,/g, "").match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
}

/** checkId = `${kind}:${month}:${metricPart}` → the record metric behind it. */
function metricOfCheckId(checkId: string): string | null {
  const parts = checkId.split(":");
  if (parts.length < 3) return null;
  const part = parts.slice(2).join(":");
  if (part === "kwh") return "electricity.grid_kwh";
  if (part === "diesel") return "fuel.diesel_l";
  return part;
}
