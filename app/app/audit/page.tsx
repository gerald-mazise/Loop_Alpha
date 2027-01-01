"use client";

/*
 * Evidence & Audit Trail — the assurance surface.
 * Three lenses on the same claim ("every number traces back to evidence"):
 *  1) the evidence index (metric → documents → methods → data quality),
 *  2) the record trace (document → extraction → review → factor → formula),
 *  3) the audit feed (every action the workspace recorded, append-only).
 */
import { useMemo, useState } from "react";
import {
  BadgeCheck,
  ChevronDown,
  ClipboardList,
  FileSearch,
  Gavel,
  Route,
  ShieldCheck,
} from "lucide-react";
import { PageTitle, Badge, GlassCard, SectionHeader, Stat, EmptyState, cn } from "@/components/ui/primitives";
import { useIntel } from "@/lib/calc/useIntel";
import { useStore } from "@/lib/store";
import { buildEvidenceIndex, auditFeed, evidenceStats, traceFor } from "@/lib/calc/evidence";
import { SC3_STATUS_LABEL, SC3_CATS } from "@/lib/ghg";
import type { CompanyDoc, OperationalRecord, Company } from "@/lib/domain";

const KIND_TONE: Record<string, "turq" | "lime" | "amber" | "coral" | "slate" | "teal" | "outline"> = {
  upload: "turq",
  extract: "outline",
  edit: "amber",
  approve: "lime",
  reject: "coral",
  correct: "amber",
  supersede: "slate",
  reconcile: "teal",
  reset: "coral",
  assign: "teal",
  task: "turq",
  "task-done": "lime",
  screen: "outline",
  instrument: "amber",
  "calc-run": "outline",
  portfolio: "teal",
};

export default function AuditPage() {
  const { company, intel } = useIntel();
  const hydrated = useStore((s) => s.hydrated);
  const docsAll = useStore((s) => s.docs);
  const recordsAll = useStore((s) => s.records);
  const audit = useStore((s) => s.audit);
  const instruments = useStore((s) => s.instruments);
  const calcRuns = useStore((s) => s.calcRuns);
  const overrides = useStore((s) => s.factorOverrides);
  const screening = useStore((s) => s.screening);

  const [openMetric, setOpenMetric] = useState<string | null>(null);

  const myDocs = useMemo(() => docsAll.filter((d) => d.companyId === company?.id), [docsAll, company]);
  const myRecords = useMemo(
    () => recordsAll.filter((r) => r.companyId === company?.id && r.status === "approved"),
    [recordsAll, company]
  );
  const myInstruments = useMemo(() => instruments.filter((i) => i.companyId === company?.id), [instruments, company]);
  const myRuns = useMemo(() => calcRuns.filter((r) => r.companyId === company?.id), [calcRuns, company]);
  const myScreening = useMemo(() => screening.filter((s) => s.companyId === company?.id), [screening, company]);

  if (!hydrated || !company) return null;

  const index = buildEvidenceIndex(company, myRecords, myDocs);
  const feed = auditFeed(audit, 80);
  const stats = evidenceStats(myDocs, myRecords, myInstruments, myRuns, overrides, myScreening);

  const traceRecord: OperationalRecord | undefined = openMetric
    ? myRecords.find((r) => r.metric === openMetric)
    : undefined;

  const byCatQuantified = new Set(intel?.ghg.byCatRows.filter((r) => r.tCO2e > 0).map((r) => r.cat));
  const screenedCount = myScreening.length;

  return (
    <div className="space-y-6">
      <PageTitle
        title="Evidence & Audit Trail"
        subtitle="Assurance lens: what evidence backs each activity, how values reached the engine, and every consequential action since onboarding."
        actions={
          <Badge tone="turq">
            <ShieldCheck size={12} /> Append-only trail
          </Badge>
        }
      />

      {/* stats */}
      <div className="grid md:grid-cols-3 xl:grid-cols-6 gap-4">
        <Stat icon={<ClipboardList size={15} />} label="Evidence documents" value={String(stats.docs)} tone="turq" foot={`${stats.syntheticDocs} synthetic (labelled)`} />
        <Stat icon={<BadgeCheck size={15} />} label="Approved records" value={String(stats.approvedRecords)} tone="lime" foot={`of ${stats.records} records total`} />
        <Stat icon={<Gavel size={15} />} label="Preserved runs" value={String(stats.runs)} tone="teal" foot="inputs digested each time" />
        <Stat icon={<FileSearch size={15} />} label="Energy instruments" value={String(stats.instruments)} tone="turq" foot={`${stats.openInstruments} unverified`} />
        <Stat icon={<Route size={15} />} label="Factor overrides" value={String(stats.overrideCount)} tone="amber" foot="company-confirmed" />
        <Stat icon={<BadgeCheck size={15} />} label="Screening coverage" value={`${screenedCount}/15`} tone="lime" foot="Scope 3 categories screened" />
      </div>

      {/* ---------------- evidence index ---------------- */}
      <GlassCard padded={false} className="overflow-hidden">
        <div className="p-5 pb-3">
          <SectionHeader
            title="Evidence index — metric by metric"
            subtitle="Each activity summed into the engine, the documents behind it, the extraction/entry method seen, and its data-quality posture."
            icon={<FileSearch size={16} />}
            className="mb-0"
          />
        </div>
        {index.length === 0 ? (
          <div className="p-5"><EmptyState icon={<FileSearch size={22} />} title="No approved records yet" body="Evidence appears here once documents are approved in Data & Evidence." /></div>
        ) : (
          <div className="border-t border-white/50">
            <div className="px-5 py-2 grid grid-cols-[1fr_86px_1fr_140px_92px] gap-3 text-[10.5px] font-bold uppercase tracking-[0.07em] text-brand-slate/55 border-b border-white/40 bg-white/30">
              <span>Activity metric</span>
              <span className="text-right">Records</span>
              <span>Documents · methods</span>
              <span>Data quality</span>
              <span className="text-right">Trace</span>
            </div>
            {index.map((row) => {
              const open = openMetric === row.metric;
              return (
                <div key={row.metric} className="border-b border-white/40 last:border-b-0">
                  <button
                    onClick={() => setOpenMetric(open ? null : row.metric)}
                    className={cn(
                      "w-full text-left px-5 py-2.5 grid grid-cols-[1fr_86px_1fr_140px_92px] gap-3 items-center hover:bg-white/40 transition-colors",
                      open && "bg-white/50"
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block text-[12.5px] font-semibold text-brand-ink truncate">{row.label}</span>
                      <span className="block text-[10.5px] text-brand-slate/55 truncate">{row.module} · {row.evidence.join(" / ")}</span>
                    </span>
                    <span className="text-right num-tabular text-[12.5px] font-bold text-brand-ink">{row.recordCount}</span>
                    <span className="text-[11px] text-brand-slate/70 truncate">
                      {row.docLabels.slice(0, 2).join(" · ") || "—"}
                      {row.docLabels.length > 2 ? ` +${row.docLabels.length - 2}` : ""}
                    </span>
                    <span>
                      {row.dqLabel && (
                        <Badge tone={row.dqLabel === "Good" ? "lime" : row.dqLabel === "Moderate" ? "amber" : "coral"}>
                          DQ {row.dqAvg?.toFixed(1)} · {row.dqLabel}
                        </Badge>
                      )}
                    </span>
                    <span className="text-right text-[10.5px] text-brand-slate/60">{open ? "close" : "open"}</span>
                  </button>
                  {open && traceRecord && traceRecord.metric === row.metric && (
                    <div className="px-5 pb-4 pt-2 bg-white/25">
                      <div className="text-[11.5px] font-bold uppercase tracking-[0.07em] text-brand-slate/60 mb-2">
                        Record trace — first record of {row.recordCount}
                      </div>
                      <TraceSteps record={traceRecord} docs={myDocs} company={company} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </GlassCard>

      {/* ---------------- screening completeness + audit feed ---------------- */}
      <div className="grid lg:grid-cols-2 gap-4">
        <GlassCard>
          <SectionHeader
            title="Scope 3 screening completeness"
            subtitle={`${byCatQuantified.size} of 15 categories carry quantified activity. ${SC3_CATS.length - screenedCount < 0 ? 0 : SC3_CATS.length - screenedCount} remainder unscreened.`}
            icon={<Route size={16} />}
          />
          <div className="space-y-1.5">
            {SC3_CATS.map((def) => {
              const scr = myScreening.find((s) => s.cat === def.cat);
              const quant = byCatQuantified.has(def.cat);
              return (
                <div key={def.cat} className="flex items-center gap-2 rounded-xl bg-white/50 border border-white/60 px-3 py-1.5">
                  <span className="text-[10.5px] font-bold text-brand-slate/55 w-6">{String(def.cat).padStart(2, "0")}</span>
                  <span className="text-[12px] text-brand-ink font-medium truncate flex-1">{def.short}</span>
                  {quant ? (
                    <Badge tone="lime"><ShieldCheck size={11} /> quantified</Badge>
                  ) : scr ? (
                    <Badge tone={scr.status === "awaiting-data" ? "amber" : "slate"}>{SC3_STATUS_LABEL[scr.status]}</Badge>
                  ) : (
                    <Badge tone="outline">not screened</Badge>
                  )}
                </div>
              );
            })}
          </div>
        </GlassCard>

        <GlassCard>
          <SectionHeader
            title="Audit feed"
            subtitle="Append-only record of consequential actions: uploads, edits, approvals, screens, instruments, runs, assignments."
            icon={<Gavel size={16} />}
            actions={<Badge tone="turq">{audit.length} events</Badge>}
          />
          {feed.length === 0 ? (
            <p className="text-[12.5px] text-brand-slate/70">No audit events yet.</p>
          ) : (
            <div className="space-y-1.5 max-h-[430px] overflow-y-auto pr-1">
              {feed.map((e, i) => (
                <div key={`${e.at}-${i}`} className="flex items-start gap-2.5 rounded-xl bg-white/50 border border-white/55 px-3 py-2">
                  <div className="pt-0.5"><Badge tone={KIND_TONE[e.kind] ?? "outline"}>{e.kind}</Badge></div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11.5px] text-brand-ink leading-snug">{e.message}</div>
                    <div className="text-[10px] text-brand-slate/50 mt-0.5">{new Date(e.at).toLocaleString()}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      </div>
    </div>
  );
}

/* ---------------- trace steps (record → factor) ---------------- */
function TraceSteps({
  record,
  docs,
  company,
}: {
  record: OperationalRecord;
  docs: CompanyDoc[];
  company: Company;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const overrides = useStore((s) => s.factorOverrides);
  const steps = traceFor(record, docs, company, overrides);
  return (
    <div className="space-y-1.5">
      {steps.map((s, i) => {
        const isOpen = open === `${i}`;
        return (
          <div key={i} className="rounded-xl bg-white/60 border border-white/70 px-3 py-2">
            <button onClick={() => setOpen(isOpen ? null : `${i}`)} className="w-full flex items-start gap-2 text-left">
              <span className={cn(
                "mt-0.5 h-5 w-5 rounded-md flex items-center justify-center text-[9.5px] font-bold shrink-0",
                s.kind === "result" ? "bg-[#A8E600]/25 text-[#2e4d00]" :
                s.kind === "factor" ? "bg-amber-200/50 text-[#7a5205]" :
                s.kind === "doc" ? "bg-[#12C7C4]/20 text-[#04595b]" : "bg-[#064E50]/10 text-[#064E50]"
              )}>
                {s.kind.slice(0, 2).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[12px] font-semibold text-brand-ink">{s.title}</span>
                <span className="block text-[11px] text-brand-slate/70 leading-snug">{s.detail}</span>
                {s.sub && <span className="block text-[10.5px] text-brand-slate/55 mt-0.5 truncate">{s.sub}</span>}
              </span>
              <ChevronDown size={13} className={cn("mt-0.5 text-brand-slate/45 transition-transform shrink-0", isOpen && "rotate-180")} />
            </button>
            {isOpen && s.meta && (
              <div className="mt-1.5 ml-7 text-[10.5px] text-brand-slate/65">{s.meta}</div>
            )}
          </div>
        );
      })}
      {steps.length === 0 && <p className="text-[11.5px] text-brand-slate/65">No trace available for this record.</p>}
    </div>
  );
}
