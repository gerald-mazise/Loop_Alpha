"use client";

/*
 * Compliance & Readiness — licence validity, evidence coverage per stage,
 * data-quality risks, and the regulatory intelligence register (orientation
 * layer: applicability comes from company attributes; summaries are
 * orientation only and never presented as legal advice).
 */
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Database,
  FileWarning,
  Gauge,
  Hourglass,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { PageTitle, Badge, Button, GlassCard, SectionHeader, Progress, EmptyState, Stat, MiniQuality, cn } from "@/components/ui/primitives";
import { useIntel } from "@/lib/calc/useIntel";
import { useStore, useCompanyDocs, useCompanyTasks } from "@/lib/store";
import { INDUSTRIES, STAGE_LABELS } from "@/lib/industries";
import type { DocRequirement } from "@/lib/domain";
import { buildReconciliation } from "@/lib/reconciliation";
import { applicableFrameworks, frameworkDocRequirements } from "@/lib/regulatory";
import { roleLabel } from "@/lib/roles";
import { fmtPct } from "@/lib/format";

export default function CompliancePage() {
  const router = useRouter();
  const company = useStore((s) => s.companies.find((c) => c.id === s.currentCompanyId) ?? null);
  const hydrated = useStore((s) => s.hydrated);
  const demoMode = useStore((s) => s.demoMode);
  const allRecords = useStore((s) => s.records);
  const docs = useCompanyDocs();
  const reconResolutions = useStore((s) => s.reconResolutions);
  const tasks = useCompanyTasks();
  const { intel } = useIntel();

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (hydrated && !company) router.replace("/onboarding?mode=workspace");
  }, [hydrated, company, router]);

  /* ---------------- per-requirement coverage ---------------- */
  const rows = useMemo(() => {
    if (!company) return [];
    const reqs: DocRequirement[] = INDUSTRIES[company.industryId].requirements;
    const approved = docs.filter((d) => d.status === "approved");
    return reqs.map((req) => {
      const rdocs = approved.filter((d) => d.requirementId === req.id);
      const fieldKeys = new Set(rdocs.flatMap((d) => Object.keys(d.extraction?.fields ?? {})));
      const rowsPresent = rdocs.reduce((n, d) => n + (d.extraction?.rows.length ?? 0), 0);
      const coveredFields = req.expectedFields.filter((f) => [...fieldKeys].some((k) => k.toLowerCase() === f.toLowerCase().replace(/\s/g, "")));
      return {
        req,
        docCount: rdocs.length,
        rowsPresent,
        coveredFields,
        status: rdocs.length > 0 ? (rowsPresent > 0 || coveredFields.length > 0 ? "ok" : "evidence-only") : "missing",
      } as const;
    });
  }, [company, docs]);

  /* ---------------- licence expiry countdowns ---------------- */
  const licences = useMemo(() => {
    return docs
      .filter((d) => d.docType.startsWith("evidence.") && d.extraction?.fields && Object.keys(d.extraction.fields).length > 0)
      .map((d) => {
        const raw = findDateField(d.extraction!.fields);
        if (!raw) return null;
        const parsed = parseDateLoose(raw);
        if (!parsed) return null;
        const daysTo = Math.ceil((parsed.getTime() - now) / 86_400_000);
        return { doc: d, expiry: parsed, daysTo };
      })
      .filter((x): x is { doc: (typeof docs)[number]; expiry: Date; daysTo: number } => !!x)
      .sort((a, b) => a.daysTo - b.daysTo);
  }, [docs, now]);

  /* ---------------- data-quality risks ---------------- */
  const risks = useMemo(() => {
    if (!company || !intel) return [];
    const open = buildReconciliation(company.id, { docs, records: allRecords, reconResolutions }).filter((c) => c.status === "mismatch" || c.status === "duplicate");
    const critical = open.filter((c) => c.severity === "critical").length;
    const approved = docs.filter((d) => d.status === "approved");
    const unreviewed = docs.length - approved.length;
    const approvedRecords = allRecords.filter((r) => r.companyId === company.id && r.status === "approved");
    const estimated = approvedRecords.filter((r) => r.evidence === "estimated").length;
    const list: Array<{ tone: "coral" | "amber" | "outline"; title: string; body: string; action: { label: string; href: string } | null }> = [];
    if (critical > 0)
      list.push({ tone: "coral", title: `${critical} critical cross-document conflict${critical === 1 ? "" : "s"}`, body: "Two document types disagree by more than 15%. A critical conflict makes the affected metric non-reportable until resolved.", action: { label: "Resolve in Reconciliation", href: "/app/reconciliation" } });
    if (open.length > 0)
      list.push({ tone: "amber", title: `${open.length} open reconciliation check${open.length === 1 ? "" : "s"}`, body: "Independent sources disagree beyond the 2% tolerance. Dashboards exclude the weaker source only after you decide.", action: { label: "Open Reconciliation", href: "/app/reconciliation" } });
    if (unreviewed > 0)
      list.push({ tone: "amber", title: `${unreviewed} document${unreviewed === 1 ? "" : "s"} awaiting review`, body: "Extracted figures must be reviewed and approved before they count. Records awaiting approval are not in any dashboard.", action: { label: "Review in Data & Evidence", href: "/app/data" } });
    if (estimated > 0)
      list.push({ tone: "outline", title: `${estimated} estimated record${estimated === 1 ? "" : "s"} in the base`, body: "Records without a source document are labelled estimated and included only where marked. Remove them here if they shouldn't be counted.", action: { label: "Inspect records", href: "/app/data" } });
    return list;
  }, [company, docs, allRecords, reconResolutions, intel]);

  if (!hydrated || !company || !intel) return null;

  const required = rows.filter((r) => r.req.mandatory === "required");
  const requiredDone = required.filter((r) => r.status !== "missing").length;
  const readinessPct = required.length ? (requiredDone / required.length) * 100 : 100;
  const stageGroups = Object.entries(
    rows.reduce<Record<number, typeof rows>>((acc, r) => {
      (acc[r.req.stage] ??= []).push(r);
      return acc;
    }, {})
  ).sort((a, b) => Number(a[0]) - Number(b[0]));

  if (!rows.length) return null;

  /* ---------------- regulatory intelligence (orientation layer) ---------------- */
  const frameworks = applicableFrameworks(company);
  const docReqs = frameworkDocRequirements(company);
  const regTasks = tasks.filter((t) => t.kind === "regulatory" && !t.done);

  return (
    <div>
      <PageTitle
        title="Compliance & Readiness"
        subtitle="Licence validity, evidence coverage by stage, and an honest list of what blocks credible reporting today."
        actions={<Badge tone={demoMode ? "amber" : "lime"}><Database size={11} /> {demoMode ? "Demo data â€” synthetic" : "Approved data"}</Badge>}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <Stat icon={<ShieldCheck size={15} />} label="Required evidence" value={`${requiredDone}/${required.length}`} foot="license-to-operate set" tone={readinessPct >= 100 ? "lime" : readinessPct > 55 ? "turq" : "amber"} />
        <Stat icon={<Gauge size={15} />} label="Readiness score" value={fmtPct(readinessPct / 100, 0)} foot="share of required docs approved" tone="turq" />
        <Stat icon={<CalendarClock size={15} />} label="Tracked licences" value={String(licences.length)} foot={licences.length ? `next expiry in ${Math.max(0, licences[0].daysTo)} days` : "no dated licences uploaded"} tone={licences.length && licences[0].daysTo < 90 ? "amber" : "teal"} />
        <Stat icon={<ClipboardList size={15} />} label="Data records" value={String(intel.coverage.recordCount)} foot="approved & provenance-stamped" tone="lime" />
      </div>

      {risks.length > 0 && (
        <div className="space-y-2.5 mb-6">
          {risks.map((r) => (
            <div
              key={r.title}
              className={cn(
                "rounded-2xl px-4 py-3 flex items-center gap-3",
                r.tone === "coral" ? "coral-chip" : r.tone === "amber" ? "amber-chip" : "glass"
              )}
            >
              {r.tone === "coral" ? <ShieldAlert size={16} className="text-[#8f3427] shrink-0" /> : <AlertTriangle size={16} className={r.tone === "amber" ? "text-[#8a5d00] shrink-0" : "text-[#064E50] shrink-0"} />}
              <div className="min-w-0 flex-1">
                <div className={cn("text-[12.5px] font-semibold", r.tone === "coral" ? "text-[#8f3427]" : r.tone === "amber" ? "text-[#7a5205]" : "text-brand-ink")}>{r.title}</div>
                <div className={cn("text-[11.5px] leading-snug mt-0.5", r.tone === "coral" ? "text-[#8f3427]/85" : r.tone === "amber" ? "text-[#7a5205]/85" : "text-brand-slate/75")}>{r.body}</div>
              </div>
              {r.action && (
                <Button variant="glass" size="sm" onClick={() => router.push(r.action!.href)} className="shrink-0">
                  {r.action.label}
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ---------------- regulatory intelligence register ---------------- */}
      <GlassCard className="mb-6" padded={false}>
        <div className="p-5 pb-3">
          <SectionHeader
            title="Regulatory intelligence — which frameworks apply & why"
            subtitle="Applicability derives from your company attributes (market, financial profile, listing, export activity) — never invented. Summaries are orientation only, not legal advice."
            icon={<ScrollText size={16} />}
            actions={<Badge tone="turq">{frameworks.length} applicable</Badge>}
            className="mb-0"
          />
        </div>
        <div className="px-5 pb-5 border-t border-white/50 pt-4 space-y-2.5">
          {frameworks.map((f) => (
            <div key={f.id} className="rounded-xl border border-white/60 bg-white/50 px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] font-semibold text-brand-ink">{f.title}</span>
                <Badge tone="outline">{f.region}</Badge>
                <Badge tone={f.audience === "all" ? "teal" : "turq"}>{f.audience === "all" ? "all entities" : f.audience}</Badge>
              </div>
              <p className="text-[11.5px] text-brand-slate/75 leading-snug mt-1">{f.orientation}</p>
              <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
                <span className="text-[10.5px] text-brand-slate/60">Deadline posture: <span className="text-[#7a5205] font-medium">{f.deadlineNote}</span></span>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {f.platformSupport.map((ps, i) => (
                  <span key={i} className="rounded-full bg-[#A8E600]/15 border border-[#A8E600]/30 px-2 py-0.5 text-[10px] text-[#2e4d00] font-medium">{ps}</span>
                ))}
              </div>
              <div className="mt-1.5 text-[10px] text-brand-slate/50 italic">{f.basis}</div>
            </div>
          ))}
          <div className="rounded-xl bg-[#064E50]/6 px-4 py-2.5 text-[11px] text-brand-slate/70">
            Evidence the platform asks for under these frameworks:
            {docReqs.map((d) => (
              <div key={d.framework.id} className="mt-1 text-[10.5px]">
                <span className="font-semibold text-brand-ink">{d.framework.title}:</span> {d.docTypes.join(" · ")}
              </div>
            ))}
          </div>
        </div>
      </GlassCard>

      {/* ---------------- regulatory queue ---------------- */}
      {regTasks.length > 0 && (
        <GlassCard className="mb-6">
          <SectionHeader
            title="Regulatory tasks in the work queue"
            subtitle="Country changes and register re-checks materialise here with an owner role. Open People & Accountability to assign and complete."
            icon={<Users size={16} />}
            actions={<Badge tone="amber">{regTasks.length} open</Badge>}
          />
          <div className="space-y-2">
            {regTasks.map((t) => (
              <div key={t.id} className="flex items-start gap-3 rounded-xl bg-white/55 border border-white/60 px-3.5 py-2.5">
                <Badge tone={t.severity === 1 ? "coral" : "amber"}>P{t.severity}</Badge>
                <div className="min-w-0 flex-1">
                  <div className="text-[12.5px] font-semibold text-brand-ink">{t.title}</div>
                  <p className="text-[11px] text-brand-slate/70 leading-snug mt-0.5">{t.detail}</p>
                </div>
                <Badge tone="turq">{t.suggestedRole ? roleLabel(t.suggestedRole) : "compliance officer"}</Badge>
                <Button size="sm" variant="glass" onClick={() => router.push("/app/people")}>Assign</Button>
              </div>
            ))}
          </div>
        </GlassCard>
      )}

      {licences.length > 0 && (
        <GlassCard className="mb-6">
          <SectionHeader title="Licences & permitted activities" subtitle="Validity dates extracted from the approved documents. Nothing is assumed â€” documents without a readable date are not listed." icon={<ScrollText size={16} />} />
          <div className="space-y-2.5">
            {licences.map(({ doc, expiry, daysTo }) => (
              <div key={doc.id} className="flex items-center gap-3 rounded-xl border border-[#064E50]/10 bg-white/45 px-4 py-3">
                <span
                  className={cn(
                    "h-9 w-9 rounded-xl flex items-center justify-center shrink-0",
                    daysTo < 0 ? "bg-[#F07867]/15 text-[#c0402e]" : daysTo < 90 ? "bg-[#F4B740]/18 text-[#8a5d00]" : "bg-[#A8E600]/18 text-[#3a5d02]"
                  )}
                >
                  {daysTo < 0 ? <ShieldAlert size={16} /> : <ScrollText size={16} />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[12.5px] font-semibold text-brand-ink truncate">{doc.requirementName}</div>
                  <div className="text-[11px] text-brand-slate/65 truncate">{doc.fileName} Â· valid to {expiry.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</div>
                </div>
                <Badge tone={daysTo < 0 ? "coral" : daysTo < 90 ? "amber" : "lime"}>
                  {daysTo < 0 ? "Expired" : daysTo < 90 ? <><Hourglass size={11} /> due in {daysTo}d</> : <><CheckCircle2 size={11} /> valid</>}
                </Badge>
              </div>
            ))}
          </div>
        </GlassCard>
      )}

      <GlassCard className="mb-6">
        <SectionHeader
          title="Evidence coverage by production stage"
          subtitle="Each industry stage lists the documents a credible report needs. You can approve anything â€” but gaps stay visible."
          icon={<ClipboardList size={16} />}
          actions={
            <Button variant="glass" size="sm" onClick={() => router.push("/app/data")}>
              <Database size={13} /> Manage in Data &amp; Evidence
            </Button>
          }
        />
        <div className="space-y-5">
          {stageGroups.map(([stage, group]) => {
            const done = group.filter((r) => r.status !== "missing").length;
            return (
              <div key={stage}>
                <div className="flex items-center gap-2.5 mb-2">
                  <span className="h-6 w-6 rounded-lg bg-[#064E50] text-white text-[11px] font-bold flex items-center justify-center shrink-0">{stage}</span>
                  <span className="font-heading font-semibold text-[13px] text-brand-ink">{STAGE_LABELS[Number(stage)] ?? `Stage ${stage}`}</span>
                  <div className="flex-1 max-w-[160px]"><Progress value={(done / group.length) * 100} tone={done === group.length ? "lime" : "turq"} /></div>
                  <span className="num-tabular text-[11px] text-brand-slate/60 font-semibold">{done}/{group.length}</span>
                </div>
                <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                  {group.map(({ req, docCount, rowsPresent, status }) => (
                    <div key={req.id} className={cn("rounded-xl border px-3.5 py-3 flex items-start gap-2.5", status === "missing" ? "border-[#064E50]/10 bg-[#064E50]/3" : "border-[#A8E600]/40 bg-[#A8E600]/8")}>
                      <span className={cn("mt-0.5 shrink-0", status === "missing" ? "text-[#064E50]/35" : "text-[#38B84A]")}>
                        {status === "missing" ? <FileWarning size={15} /> : <CheckCircle2 size={15} />}
                      </span>
                      <div className="min-w-0">
                        <div className="text-[12px] font-semibold text-brand-ink leading-tight">{req.short}</div>
                        <div className="text-[10.5px] text-brand-slate/65 mt-0.5 leading-snug">
                          {status === "missing" ? (
                            "Not uploaded yet"
                          ) : status === "evidence-only" ? (
                            <>Attached as evidence (no data extracted)</>
                          ) : (
                            <>{docCount} doc{docCount === 1 ? "" : "s"} Â· {rowsPresent} row{rowsPresent === 1 ? "" : "s"} extracted</>
                          )}
                        </div>
                      </div>
                      {req.mandatory === "required" && status === "missing" && <Badge tone="amber" className="!text-[9px] !px-1.5 !h-[18px] ml-auto shrink-0">required</Badge>}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </GlassCard>

      <div className="grid md:grid-cols-3 gap-3">
        <MiniQuality
          icon={<Sparkles size={14} />}
          label="Credible today"
          value={fmtPct(readinessPct / 100, 0)}
          note="Share of required evidence approved â€” reports can claim this scope."
        />
        <MiniQuality
          icon={<FileWarning size={14} />}
          label="Blocked items"
          value={String(rows.filter((r) => r.status === "missing" && r.req.mandatory === "required").length)}
          note="Required documents still missing. Reports list them as data gaps."
        />
        <MiniQuality
          icon={<AlertTriangle size={14} />}
          label="Illustrative factors"
          value="flagged"
          note="Every unverified conversion factor is marked in charts and reports."
        />
      </div>
    </div>
  );
}

/* helpers ---------------------------------------------------------------- */
function findDateField(fields: Record<string, { value?: unknown; display?: unknown }>): string | null {
  for (const key of ["validTo", "expiry", "expiryDate", "validUntil", "valid_to"]) {
    const f = fields[key];
    const v = f?.value ?? f?.display;
    if (typeof v === "string" && v.trim()) return v;
  }
  return null;
}

function parseDateLoose(raw: string): Date | null {
  const s = raw.trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  m = s.match(/^(\d{4})-(\d{2})$/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, 1);
  m = s.match(/^(\d{4})$/);
  if (m) return new Date(Number(m[1]), 11, 31);
  m = s.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})$/);
  if (m) {
    const yr = Number(m[3]) < 100 ? 2000 + Number(m[3]) : Number(m[3]);
    return new Date(yr, Number(m[2]) - 1, Number(m[1]));
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}
