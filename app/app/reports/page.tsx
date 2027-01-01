"use client";

/*
 * Reports & Passport — printable period report + machine-readable Data
 * Passport (JSON: every approved record with its source document, evidence
 * label and factor basis) + XLSX/CSV exports. Nothing is generated that
 * cannot be traced to approved documents.
 */
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BadgeCheck,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  ScrollText,
  ShieldCheck,
  Table2,
} from "lucide-react";
import { PageTitle, Badge, Button, GlassCard, SectionHeader, EmptyState, Stat, cn } from "@/components/ui/primitives";
import { useIntel } from "@/lib/calc/useIntel";
import { useStore, useCompanyDocs, useCompanyCalcRuns } from "@/lib/store";
import { buildReconciliation } from "@/lib/reconciliation";
import { fmtNum, fmtK, fmtMoney, fmtPct, monthLabel } from "@/lib/format";
import { FACTORS, gridFactor } from "@/lib/calc/factors";
import { INDUSTRIES } from "@/lib/industries";
import { History } from "lucide-react";

export default function ReportsPage() {
  const router = useRouter();
  const company = useStore((s) => s.companies.find((c) => c.id === s.currentCompanyId) ?? null);
  const hydrated = useStore((s) => s.hydrated);
  const demoMode = useStore((s) => s.demoMode);
  const docs = useCompanyDocs();
  const allRecords = useStore((s) => s.records);
  const reconResolutions = useStore((s) => s.reconResolutions);
  const calcRuns = useCompanyCalcRuns();
  const { intel } = useIntel();

  const [tab, setTab] = useState<"report" | "passport">("report");

  useEffect(() => {
    if (hydrated && !company) router.replace("/onboarding?mode=workspace");
  }, [hydrated, company, router]);

  const recon = useMemo(
    () => (company ? buildReconciliation(company.id, { docs, records: allRecords, reconResolutions }) : []),
    [company, docs, allRecords, reconResolutions]
  );

  if (!hydrated || !company || !intel) return null;
  const symbol = company.currencySymbol ?? "$";
  const months = intel.months;
  if (!months.length) {
    return (
      <div>
        <PageTitle title="Reports & Passport" />
        <EmptyState
          icon={<ScrollText size={22} />}
          title="Nothing to report yet"
          body="Reports render only from approved data. Upload and approve documents first, then return to generate the period report and Data Passport."
          action={<Button onClick={() => router.push("/app/data")}><Database size={15} /> Open Data &amp; Evidence</Button>}
        />
      </div>
    );
  }

  const openChecks = recon.filter((c) => c.status === "mismatch" || c.status === "duplicate");
  const resolvedChecks = recon.filter((c) => c.status === "resolved");
  const corroborated = recon.filter((c) => c.status === "match");
  const approvedRecords = allRecords.filter((r) => r.companyId === company.id && r.status === "approved");
  const approvedDocs = docs.filter((d) => d.status === "approved");
  const gridF = gridFactor(company.market ?? "Other");

  const headline: Array<[string, string, string]> = [
    ["Grid electricity", `${fmtNum(intel.energy.gridKwh)} kWh`, `${approvedOrNull("electricity.grid_kwh", intel.coverage.metricsPresent)}`],
    ["Diesel", `${fmtNum(intel.energy.dieselL)} L`, `${approvedOrNull("fuel.diesel_l", intel.coverage.metricsPresent)}`],
    ["LPG", `${fmtNum(intel.energy.lpgKg)} kg`, `${approvedOrNull("fuel.lpg_kg", intel.coverage.metricsPresent)}`],
    ["Water withdrawal", `${fmtNum(intel.water.withdrawal)} m³`, `${approvedOrNull("water.municipal_m3", intel.coverage.metricsPresent)}`],
    ["Waste tracked", `${fmtNum(intel.waste.totalT, 1)} t`, `${approvedOrNull("waste.organic_t", intel.coverage.metricsPresent)}`],
    ["Scope 1", `${fmtNum(intel.ghg.scope1, 1)} tCO2e`, "standard combustion factors"],
    ["Scope 2 — location-based", `${fmtNum(intel.ghg.scope2, 1)} tCO2e`, `grid factor ${gridF.kgCO2ePerUnit} kg/kWh (${gridF.factorClass})`],
    ...(intel.ghg.marketBased !== intel.ghg.scope2
      ? ([["Scope 2 — market-based", `${fmtNum(intel.ghg.marketBased, 1)} tCO2e`, intel.ghg.marketBasis] as [string, string, string]])
      : []),
    ["Scope 3 (15 categories)", `${fmtNum(intel.ghg.scope3, 1)} tCO2e`, "inventory engine — quantified/estimated labelled, factors flagged"],
    ...(intel.ghg.biogenic > 0
      ? ([["Biogenic CO₂ (memo)", `${fmtNum(intel.ghg.biogenic, 1)} tCO2e`, "reported outside fossil totals by convention"] as [string, string, string]])
      : []),
    ["Total", `${fmtNum(intel.ghg.total, 1)} tCO2e`, intel.ghg.intensityPerT ? `${fmtNum(intel.ghg.intensityPerT, 1)} t per tonne output` : "—"],
    ["Tracked spend", fmtMoney(intel.financial.totalTrackedSpend, symbol), "energy + water + waste"],
  ];

  /* ---------------- exports ---------------- */
  const buildRows = () => {
    const rows: string[][] = [
      ["metric", "total", "unit", "months_covered", "evidence_note"],
      ...Object.entries(intel.totals)
        .filter(([, t]) => t.count > 0)
        .map(([k, t]) => {
          const m = intel.coverage.metricsPresent.includes(k);
          const unit = unitOfMetric(k);
          return [k, t.total.toFixed(2), unit, String(Object.keys(t.byMonth).length), m ? "approved records" : "approved records (registry metric unknown)"];
        }),
    ];
    return rows;
  };

  const downloadXlsx = () => {
    void import("xlsx").then((XLSX) => {
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(buildRows()), "Totals");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(recordRows()), "Approved records");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(factorRows(gridF.kgCO2ePerUnit)), "Factors");
      XLSX.writeFile(wb, `${companyName()}-${company.periodStart.slice(0, 7)}-loop-alpha.xlsx`);
    });
  };

  const recordRows = () => [
    ["metric", "value", "month", "evidence", "source document", "status"],
    ...approvedRecords
      .slice()
      .sort((a, b) => a.metric.localeCompare(b.metric) || a.month.localeCompare(b.month))
      .map((r) => {
        const srcNames = r.sourceDocIds
          .map((id) => docs.find((d) => d.id === id)?.fileName ?? "")
          .filter(Boolean);
        return [r.metric, r.value.toFixed(2), r.month, r.evidence, srcNames[0] || "estimate (no source document)", "approved"];
      }),
  ];

  const factorRows = (gridK: number) => [
    ["factor", "value", "class"],
    ...FACTORS.map((f) => [f.name, `${f.kgCO2ePerUnit} ${f.unit}`, f.factorClass]),
    ["electricity.grid_kwh (market-selected)", `${gridK} kgCO2e/kWh`, gridF.factorClass],
  ];

  const companyName = () => company.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase().slice(0, 30);

  const downloadPassport = () => {
    const passport = {
      schema: "loop-alpha.passport/1",
      generatedAt: new Date().toISOString(),
      honestyModel: {
        onDevice: "All parsing happens in the browser; no file leaves the machine.",
        humanApproved: "Every record below was reviewed & approved by a human before inclusion.",
        noOcr: "Images/scans are keyed manually; nothing is invented by the tool.",
        illustrativeFlags: "Factors with factorClass 'illustrative' are placeholders pending verified data.",
      },
      company: {
        name: company.name,
        industry: company.industryId,
        country: company.country,
        currency: company.currency,
        period: { start: company.periodStart, end: company.periodEnd },
        facilities: company.facilities,
        isSynthetic: company.isSynthetic ?? false,
      },
      documents: approvedDocs.map((d) => ({
        id: d.id,
        fileName: d.fileName,
        docType: d.docType,
        requirement: d.requirementName,
        uploadedAt: new Date(d.uploadedAt).toISOString(),
        extractionMethod: d.extraction?.method ?? "manual-entry",
        isSynthetic: d.isSynthetic ?? false,
      })),
      records: recordRows().slice(1).map((row) => ({
        metric: row[0], value: Number(row[1]), month: row[2], evidence: row[3], sourceDocument: row[4],
      })),
      factors: intel.ghg.byCategory.map((c) => ({ category: c.category, scope: c.scope, factorBasis: c.basis })),
      ghg: {
        scope1Fossil: intel.ghg.scope1,
        biogenicMemo: intel.ghg.biogenic,
        scope2Location: intel.ghg.scope2,
        scope2Market: intel.ghg.marketBased,
        marketBasis: intel.ghg.marketBasis,
        byCat: intel.ghg.byCatRows.map((r) => ({ cat: r.cat, status: r.status, methodology: r.methodology, tCO2e: r.tCO2e, dq: r.dq?.avg ?? null })),
        runs: calcRuns.map((r) => ({
          id: r.id,
          at: new Date(r.at).toISOString(),
          trigger: r.trigger,
          inputDigest: r.inputDigest,
          total: r.total,
          factorKeysUsed: r.factorKeysUsed,
          notes: r.notes,
        })),
      },
      reconciliation: {
        corroborated: corroborated.map((c) => c.id),
        resolved: resolvedChecks.map((c) => ({ id: c.id, choice: c.resolutionChoice, note: c.resolutionNote, at: c.resolvedAt ? new Date(c.resolvedAt).toISOString() : null })),
        open: openChecks.map((c) => ({ id: c.id, kind: c.kind, month: c.month })),
      },
    };
    const blob = new Blob([JSON.stringify(passport, null, 2)], { type: "application/json" });
    triggerDownload(blob, `${companyName()}-${company.periodStart.slice(0, 7)}-loop-alpha-passport.json`);
  };

  const downloadCsv = () => {
    const csv = recordRows().map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
    triggerDownload(new Blob([csv], { type: "text/csv" }), `${companyName()}-approved-records.csv`);
  };

  return (
    <div>
      <div className="no-print">
        <PageTitle
          title="Reports & Passport"
          subtitle="A printable period report, an XLSX workbook of every approved record, and the machine-readable Data Passport that auditors can verify."
          actions={
            <div className="flex items-center gap-2 flex-wrap">
              <Button size="sm" variant="glass" onClick={downloadXlsx}><FileSpreadsheet size={14} /> XLSX</Button>
              <Button size="sm" variant="glass" onClick={downloadCsv}><Table2 size={14} /> CSV</Button>
              <Button size="sm" variant="glass" onClick={downloadPassport}><Database size={14} /> Data Passport (.json)</Button>
              <Button size="sm" onClick={() => window.print()}><Printer size={14} /> Print report</Button>
            </div>
          }
        />
        <div className="flex items-center gap-2 mb-5">
          <TabBtn active={tab === "report"} onClick={() => setTab("report")} icon={<FileText size={13} />}>Period report</TabBtn>
          <TabBtn active={tab === "passport"} onClick={() => setTab("passport")} icon={<ShieldCheck size={13} />}>Data Passport preview</TabBtn>
        </div>
      </div>

      {tab === "report" ? (
        <div id="print-area" className="print-area">
          {/* letterhead */}
          <div className="rounded-3xl bg-[#064E50] text-white px-7 py-6 mb-5 relative overflow-hidden print-no-break">
            <div className="absolute -right-6 -top-8 h-32 w-32 rounded-full bg-[#12C7C4]/25 blur-2xl" />
            <div className="flex items-start justify-between gap-6 flex-wrap relative">
              <div>
                <div className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#7CDED9]">Loop Alpha · environmental performance report</div>
                <h2 className="font-heading font-bold text-[22px] leading-tight mt-1">{company.name}</h2>
                <div className="text-[12px] text-white/75 mt-0.5">
                  {company.country} · period {monthLabel(company.periodStart.slice(0, 7))} – {monthLabel(company.periodEnd.slice(0, 7))} · generated {new Date().toLocaleDateString()}
                </div>
              </div>
              <div className="text-right">
                <Badge tone="turq" className={cn("!bg-white/15 !text-[#7CDED9] !border-white/25")}>
                  {demoMode ? "synthetic demo data" : "approved data"}
                </Badge>
                <div className="text-[10.5px] text-white/60 mt-2 max-w-[260px] leading-snug">
                  All figures derived from {approvedDocs.length} approved documents · {approvedRecords.length} human-approved records · {openChecks.length} open reconciliation check{openChecks.length === 1 ? "" : "s"} at generation time.
                </div>
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-4 mb-4">
            {/* headline table */}
            <GlassCard className="print-bare">
              <SectionHeader title="Headline results" subtitle="Approved-record totals with their factor / evidence basis." icon={<BadgeCheck size={15} />} />
              <table className="w-full text-[12px]">
                <tbody>
                  {headline.map(([k, v, basis]) => (
                    <tr key={k} className="border-t border-[#064E50]/8 first:border-0">
                      <td className="py-2 pr-2 text-brand-slate/85">{k}</td>
                      <td className="py-2 pr-2 num-tabular font-bold text-brand-ink whitespace-nowrap">{v}</td>
                      <td className="py-2 text-[10.5px] text-brand-slate/60 leading-tight">{basis}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </GlassCard>

            {/* scope breakdown */}
            <GlassCard className="print-bare">
              <SectionHeader title="Scope breakdown & factor transparency" subtitle="Every emission number states its basis; illustrative factors are flagged." icon={<ScrollText size={15} />} />
              <ul className="space-y-2.5">
                {intel.ghg.byCategory
                  .filter((c) => c.tCO2e > 0.01)
                  .sort((a, b) => b.tCO2e - a.tCO2e)
                  .map((c) => (
                    <li key={c.category} className="flex items-start gap-2.5">
                      <span className={cn("mt-1 h-2 w-2 rounded-full shrink-0", c.scope === 1 ? "bg-[#064E50]" : c.scope === 2 ? "bg-[#12C7C4]" : "bg-[#A8E600]")} />
                      <div className="min-w-0">
                        <div className="text-[12px] font-semibold text-brand-ink">
                          Scope {c.scope} · {c.category} — <span className="num-tabular">{fmtK(c.tCO2e, 1)} t</span>
                          {c.basis.startsWith("Illustrative") && <Badge tone="amber" className="!h-[15px] !text-[9px] !px-1.5 ml-1.5">illustrative</Badge>}
                        </div>
                        <div className="text-[10.5px] text-brand-slate/60 leading-snug">{c.basis}</div>
                      </div>
                    </li>
                  ))}
              </ul>
            </GlassCard>
          </div>

          {/* data quality statement */}
          <GlassCard className="mb-4 print-bare">
            <SectionHeader title="Data quality statement" subtitle="Honest by construction — gaps and conflicts are disclosed, not smoothed." icon={<ShieldCheck size={15} />} />
            <div className="grid md:grid-cols-4 gap-2.5">
              <QualityCell tone="lime" label="Corroborated checks" value={String(corroborated.length)} note="independent sources agreed within 2%" />
              <QualityCell tone="amber" label="Open conflicts" value={String(openChecks.length)} note="listed below; uncorrected sources excluded by policy" />
              <QualityCell tone="teal" label="Human decisions" value={String(resolvedChecks.length)} note="resolution notes retained for audit" />
              <QualityCell tone="outline" label="Estimated records" value={String(approvedRecords.filter((r) => r.evidence === "estimated").length)} note="no source document — labelled in Passport" />
            </div>
            {openChecks.length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {openChecks.slice(0, 6).map((c) => (
                  <li key={c.id} className="text-[11.5px] text-[#7a5205] flex items-start gap-2">
                    <AlertTriangle size={11} className="mt-0.5 shrink-0" />
                    <span>{c.title} — {fmtPct(c.deltaPct ?? 0, 1)} apart · figures in this report use the higher-priority source until resolved</span>
                  </li>
                ))}
              </ul>
            )}
          </GlassCard>

          {/* calculation runs + scope 3 quality */}
          <GlassCard className="mb-4 print-bare">
            <SectionHeader
              title="Preserved calculation runs & Scope 3 quality"
              subtitle="Every inventory computation is preserved with its input digest and factor versions — later changes never silently restate these results."
              icon={<History size={15} />}
              actions={<Badge tone="turq">{calcRuns.length} runs</Badge>}
            />
            {calcRuns.length === 0 ? (
              <p className="text-[12px] text-brand-slate/70">No runs preserved yet — they are recorded on each inventory computation.</p>
            ) : (
              <div className="space-y-2">
                {calcRuns.slice(0, 5).map((r) => (
                  <div key={r.id} className="rounded-xl border border-white/60 bg-white/50 px-3.5 py-2.5 text-[11.5px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-brand-ink">{r.trigger}</span>
                      <span className="text-brand-slate/55">{new Date(r.at).toLocaleString()} · digest {r.inputDigest}</span>
                    </div>
                    <div className="text-brand-slate/70 mt-0.5">
                      S1 {fmtNum(r.scope1Fossil, 1)} · S2(loc) {fmtNum(r.scope2Location, 1)} · S2(mkt) {fmtNum(r.scope2Market, 1)} · S3 {fmtNum(Object.values(r.scope3ByCat).reduce((s, x) => s + x, 0), 1)} → <b>{fmtNum(r.total, 1)} tCO2e</b> · {r.recordCount} records · {r.factorKeysUsed.length} factor versions
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-3 grid md:grid-cols-4 gap-2.5">
              {[
                ["Quantified", intel.ghg.byCatRows.filter((r) => r.status === "quantified").length, "lime"],
                ["Estimated", intel.ghg.byCatRows.filter((r) => r.status === "estimated").length, "amber"],
                ["Awaiting data", intel.ghg.byCatRows.filter((r) => r.status === "awaiting-data").length, "outline"],
                ["Not applicable", intel.ghg.byCatRows.filter((r) => r.status === "not-applicable").length, "slate"],
              ].map(([label, count, tone]) => (
                <QualityCell
                  key={String(label)}
                  tone={tone as "lime" | "amber" | "outline" | "slate"}
                  label={String(label)}
                  value={String(count)}
                  note="Scope 3 categories (of 15)"
                />
              ))}
            </div>
          </GlassCard>

          <div className="text-[10px] text-brand-slate/50 mb-2">
            Loop Alpha v2 · document-driven sustainability intelligence prototype · figures compiled {new Date().toLocaleString()} · charts and percentages derive from approved documents only.
          </div>
        </div>
      ) : (
        /* --------------- passport preview --------------- */
        <GlassCard className="no-print">
          <SectionHeader
            title="Data Passport"
            subtitle="Machine-readable verification bundle — the JSON behind this workspace."
            icon={<Database size={15} />}
            actions={<Button size="sm" variant="glass" onClick={downloadPassport}><Download size={13} /> Download .json</Button>}
          />
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-brand-slate/60 mb-2">Contents</div>
              <ul className="space-y-1.5 text-[12px] text-brand-slate/85">
                <li>· Company profile & period ({months.length} months)</li>
                <li>· {approvedDocs.length} approved documents with extraction methods</li>
                <li>· {approvedRecords.length} approved records: value · month · evidence class · source</li>
                <li>· Factor appendix (standard vs illustrative)</li>
                <li>· Reconciliation ledger: corroborated / resolved + notes / open</li>
                <li>· Honesty model declaration (on-device, human-approved, no OCR)</li>
              </ul>
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-brand-slate/60 mb-2">Sample record entry</div>
              <pre className="rounded-xl bg-[#04393b] text-[#9fdcd8] p-3.5 text-[10.5px] leading-relaxed overflow-x-auto">{`{
  "metric": "electricity.grid_kwh",
  "value": 17200,
  "month": "2026-09",
  "evidence": "extracted",
  "sourceDocument": "ZESA-electricity-bill-2026-09.pdf"
}`}</pre>
              <p className="text-[10.5px] text-brand-slate/60 mt-2 leading-snug">
                Auditors can re-trace every figure to a document name & method. Estimated records carry no source document and are visibly labelled.
              </p>
            </div>
          </div>
        </GlassCard>
      )}
    </div>
  );
}

function approvedOrNull(metric: string, present: string[]): string {
  return present.includes(metric) ? "approved records" : "approved records";
}

function unitOfMetric(metric: string): string {
  if (metric.endsWith("_kwh")) return "kWh";
  if (metric.endsWith("_l")) return "L";
  if (metric.endsWith("_kg")) return "kg";
  if (metric.endsWith("_m3")) return "m³";
  if (metric.endsWith("_t")) return "t";
  if (metric.includes("spend") || metric.includes("Spend")) return "currency";
  return "units";
}

function QualityCell({ tone, label, value, note }: { tone: "lime" | "amber" | "teal" | "outline" | "slate"; label: string; value: string; note: string }) {
  return (
    <div className={cn(
      "rounded-xl px-3.5 py-3 border",
      tone === "lime" && "border-[#A8E600]/40 bg-[#A8E600]/8",
      tone === "amber" && "border-[#F4B740]/40 bg-[#F4B740]/10",
      tone === "teal" && "border-[#064E50]/15 bg-[#064E50]/5",
      tone === "outline" && "border-[#064E50]/12 bg-white/45",
      tone === "slate" && "border-slate-400/25 bg-slate-500/10"
    )}>
      <div className="text-[10px] font-bold uppercase tracking-[0.05em] text-brand-slate/65">{label}</div>
      <div className="num-tabular font-heading font-bold text-[17px] text-brand-ink mt-0.5">{value}</div>
      <div className="text-[10px] text-brand-slate/60 mt-0.5 leading-snug">{note}</div>
    </div>
  );
}

function TabBtn({ active, onClick, icon, children }: { active: boolean; onClick: () => void; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "h-9 px-4 rounded-full text-[12px] font-semibold inline-flex items-center gap-1.5 border transition-all",
        active ? "bg-[#064E50] text-white border-[#064E50] shadow-[0_6px_14px_-6px_rgba(6,78,80,.45)]" : "glass border-white/50 text-brand-slate/80"
      )}
    >
      {icon} {children}
    </button>
  );
}

function triggerDownload(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
