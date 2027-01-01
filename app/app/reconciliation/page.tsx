"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeftRight,
  BadgeCheck,
  Check,
  Clock3,
  Copy,
  FileText,
  History,
  MessageSquareText,
  RotateCcw,
  Scale,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import { PageTitle, Badge, Button, GlassCard, EmptyState, Stat, cn } from "@/components/ui/primitives";
import { Drawer } from "@/components/ui/overlay";
import { useStore, useCompanyDocs } from "@/lib/store";
import { buildReconciliation } from "@/lib/reconciliation";
import type { CompanyDoc, ReconciliationCheck, OperationalRecord } from "@/lib/domain";

export default function ReconciliationPage() {
  const router = useRouter();
  const company = useStore((s) => s.companies.find((c) => c.id === s.currentCompanyId) ?? null);
  const hydrated = useStore((s) => s.hydrated);
  const allRecords = useStore((s) => s.records);
  const docs = useCompanyDocs();
  const reconResolutions = useStore((s) => s.reconResolutions);
  const setReconResolution = useStore((s) => s.setReconResolution);
  const clearReconResolution = useStore((s) => s.clearReconResolution);
  const removeDoc = useStore((s) => s.removeDoc);
  const toast = useStore((s) => s.toast);

  const [filter, setFilter] = useState<"open" | "resolved" | "matches" | "all">("open");
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [noteFor, setNoteFor] = useState<string | null>(null);

  useEffect(() => {
    if (hydrated && !company) router.replace("/onboarding?mode=workspace");
  }, [hydrated, company, router]);

  const checks = useMemo(
    () => (company ? buildReconciliation(company.id, { docs, records: allRecords, reconResolutions }) : []),
    [company, docs, allRecords, reconResolutions]
  );

  const open = checks.filter((c) => isProblem(c));
  const resolved = checks.filter((c) => c.status === "resolved");
  const matches = checks.filter((c) => c.status === "match");
  const critical = open.filter((c) => c.severity === "critical").length;
  const duplicates = checks.filter((c) => c.kind === "duplicate").filter((c) => c.status !== "resolved");

  const visible = filter === "open" ? open : filter === "resolved" ? resolved : filter === "matches" ? matches : [...open, ...duplicates, ...resolved, ...matches];

  if (!hydrated || !company) return null;

  return (
    <div>
      <PageTitle
        title="Reconciliation"
        subtitle="When two independent documents report the same quantity, Loop Alpha puts them side by side — it never averages a conflict or picks silently. You decide which source is defensible; the losing records stay in the audit trail."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <Stat icon={<AlertTriangle size={15} />} label="Open decisions" value={String(open.length)} foot="mismatched documents" tone={open.length ? "amber" : "lime"} />
        <Stat icon={<XCircle size={15} />} label="Critical" value={String(critical)} foot="more than 15% apart" tone={critical ? "coral" : "turq"} />
        <Stat icon={<BadgeCheck size={15} />} label="Resolved by you" value={String(resolved.length)} foot="with full audit trail" tone="lime" />
        <Stat icon={<ShieldCheck size={15} />} label="Corroborated" value={String(matches.length)} foot="sources agree within 2%" tone="turq" />
      </div>

      {duplicates.length > 0 && (
        <div className="coral-chip rounded-2xl p-4 mb-6 flex items-center gap-3">
          <Copy size={16} className="text-[#8f3427] shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="font-heading font-semibold text-[13px] text-[#8f3427]">
              {duplicates.length} duplicate file{duplicates.length === 1 ? "" : "s"} uploaded
            </div>
            <div className="text-[11.5px] text-[#8f3427]/80">Identical content uploaded twice double-counts figures. Keep one copy in Data &amp; Evidence and remove the rest.</div>
          </div>
          <Button variant="glass" size="sm" onClick={() => router.push("/app/data")}>
            Review in Data &amp; Evidence
          </Button>
        </div>
      )}

      <div className="flex items-center gap-2 mb-5 flex-wrap">
        <FilterChip active={filter === "open"} onClick={() => setFilter("open")} count={open.length} label="Needs decision" />
        <FilterChip active={filter === "resolved"} onClick={() => setFilter("resolved")} count={resolved.length} label="Resolved" />
        <FilterChip active={filter === "matches"} onClick={() => setFilter("matches")} count={matches.length} label="Corroborated" />
        <FilterChip active={filter === "all"} onClick={() => setFilter("all")} count={checks.length} label="Everything" />
      </div>

      {open.length === 0 && filter === "open" && (
        <EmptyState
          icon={<ShieldCheck size={22} />}
          title="Everything cross-checks"
          body="All independent document pairs agree within the 2% tolerance (critical threshold: 15%). New mismatches appear here automatically when documents disagree."
        />
      )}

      <div className="space-y-4">
        {visible.map((check) => (
          <CheckCard
            key={check.id}
            check={check}
            docs={docs}
            records={allRecords}
            onOpenDoc={(id) => setActiveDocId(id)}
            onResolve={(choice, losingDocIds, note) => {
              const losing = losingRecords(company.id, check, losingDocIds, allRecords);
              setReconResolution({
                checkId: check.id,
                choice,
                note: note || undefined,
                at: Date.now(),
                supersedeRecordIds: losing.map((r) => r.id),
              });
              toast({
                title: "Source decided — dashboards updated",
                body: `${losing.length} record${losing.length === 1 ? "" : "s"} from the other source ${losing.length === 1 ? "is" : "are"} excluded from dashboards (kept in the audit trail).`,
                tone: "success",
              });
            }}
            onClear={() => {
              clearReconResolution(check.id);
              toast({ title: "Decision cleared", body: "Both sources are back in play; the check reopens.", tone: "info" });
            }}
            onDeleteCopy={(docId, fileName) => {
              removeDoc(docId);
              toast({
                title: "Copy deleted",
                body: `“${fileName}” removed. Its figures are out of the engine; if only one identical copy remains, the duplicate check clears itself.`,
                tone: "success",
              });
            }}
            onKeepFirst={(removeIds, keeperName) => {
              removeIds.forEach((id) => removeDoc(id));
              toast({
                title: `${removeIds.length} duplicate copy${removeIds.length === 1 ? "" : "s"} deleted`,
                body: `Kept “${keeperName}” — dashboards count each unit once again.`,
                tone: "success",
              });
            }}
            noteUI={
              noteFor === check.id ? (
                <NoteBox
                  onCancel={() => setNoteFor(null)}
                  onSave={(n) => {
                    const losing: string[] =
                      check.status === "resolved" && check.resolutionChoice && check.resolutionChoice !== "note"
                        ? losingRecords(company.id, check, check.resolutionChoice === "left" ? check.rightDocIds : check.leftDocIds, allRecords).map((r) => r.id)
                        : [];
                    setReconResolution({ checkId: check.id, choice: "note", note: n, at: Date.now(), supersedeRecordIds: losing });
                    if (check.status !== "resolved") {
                      // note-only: also restore existing losers, keep both sources live? No — a note resolves without choosing.
                    }
                    setNoteFor(null);
                    toast({ title: "Note saved", body: "Check marked resolved with your explanation on the audit trail.", tone: "success" });
                  }}
                />
              ) : null
            }
            onStartNote={() => {
              setNoteFor(check.id);
            }}
          />
        ))}
      </div>

      {visible.length === 0 && filter !== "open" && (
        <EmptyState icon={<Clock3 size={22} />} title={`No ${filter} checks yet`} body="Upload more document types — bills plus meter readings, invoices plus logs — and independent pairs will be cross-checked here." />
      )}

      {/* quick doc drawer (view-only doc reference) */}
      <Drawer open={!!activeDocId && docs.some((d) => d.id === activeDocId)} onClose={() => setActiveDocId(null)} title="Source document" subtitle={docs.find((d) => d.id === activeDocId)?.fileName}>
        {(() => {
          const d = docs.find((x) => x.id === activeDocId);
          if (!d) return null;
          return (
            <div className="space-y-3">
              <div className="glass rounded-2xl p-4">
                <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-brand-slate/60 mb-1">Document type</div>
                <div className="text-[13px] font-semibold text-brand-ink">{d.docType.replace(".", " — ")}</div>
                {d.extraction?.method && (
                  <>
                    <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-brand-slate/60 mt-3 mb-1">Extraction method</div>
                    <div className="text-[13px] font-semibold text-brand-ink">{d.extraction.method}</div>
                  </>
                )}
              </div>
              <Button variant="glass" size="sm" onClick={() => router.push("/app/data")}>
                <FileText size={13} /> Open in Data &amp; Evidence for full detail
              </Button>
            </div>
          );
        })()}
      </Drawer>
    </div>
  );
}

/* ------------------------------ check card ------------------------------ */
function CheckCard({
  check,
  docs,
  records,
  onResolve,
  onClear,
  onOpenDoc,
  onDeleteCopy,
  onKeepFirst,
  noteUI,
  onStartNote,
}: {
  check: ReconciliationCheck;
  docs: CompanyDoc[];
  records: OperationalRecord[];
  onResolve: (choice: "left" | "right", losingDocIds: string[], note?: string) => void;
  onClear: () => void;
  onOpenDoc: (docId: string) => void;
  onDeleteCopy: (docId: string, fileName: string) => void;
  onKeepFirst: (removeDocIds: string[], keeperFileName: string) => void;
  noteUI: React.ReactNode;
  onStartNote: () => void;
}) {
  const resolvedPerson = check.status === "resolved";
  const problem = isProblem(check);
  const sevTone = check.severity === "critical" ? "coral" : check.severity === "warning" ? "amber" : "lime";

  const leftDocs = docs.filter((d) => check.leftDocIds.includes(d.id));
  const rightDocs = docs.filter((d) => check.rightDocIds.includes(d.id));

  /* duplicates: every copy of the same content, earliest upload first */
  const dupDocs = check.kind === "duplicate"
    ? [...docs.filter((d) => check.leftDocIds.includes(d.id))].sort((a, b) => a.uploadedAt - b.uploadedAt)
    : [];
  const dupKeeper = dupDocs[0];
  const dupRemovable = dupDocs.slice(1);

  return (
    <GlassCard className={cn(
      "relative overflow-hidden",
      problem && check.severity === "critical" && "border-[#F07867]/40",
      problem && check.severity === "warning" && "border-[#F4B740]/40"
    )}>
      <div className="flex items-start justify-between gap-3 mb-3 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <Badge tone={check.status === "match" ? "lime" : resolvedPerson ? "turq" : sevTone}>
            {check.status === "match" ? <ShieldCheck size={11} /> : check.status === "resolved" ? <BadgeCheck size={11} /> : <AlertTriangle size={11} />}
            {check.status === "match" ? "Sources agree" : check.status === "resolved" ? "Resolved" : check.kind === "duplicate" ? "Duplicate" : check.severity === "critical" ? "Critical mismatch" : check.severity === "warning" ? "Mismatch" : "Check"}
          </Badge>
          <span className="font-heading font-semibold text-[13.5px] text-brand-ink">{check.title}</span>
        </div>
        <div className="flex items-center gap-2">
          {check.deltaPct !== undefined && (
            <Badge tone={check.deltaPct < 0.02 ? "lime" : check.deltaPct > 0.15 ? "coral" : "amber"}>
              {check.deltaPct === undefined ? "" : `${(check.deltaPct * 100).toFixed(1)}% apart`}
            </Badge>
          )}
        </div>
      </div>

      {/* side-by-side (value checks); duplicates show the copy manager instead */}
      {check.kind !== "duplicate" && (
      <div className="grid sm:grid-cols-[1fr_auto_1fr] items-stretch gap-3 mb-3">
        <ValuePanel
          label={check.leftSource}
          value={check.leftValue}
          docs={leftDocs}
          onOpenDoc={onOpenDoc}
          highlight={resolvedPerson && check.resolutionChoice === "left"}
          dim={resolvedPerson && check.resolutionChoice === "right"}
        />
        <div className="hidden sm:flex items-center justify-center">
          <span className={cn("h-10 w-10 rounded-full flex items-center justify-center", problem ? "bg-[#F4B740]/18 text-[#8a5d00]" : "bg-[#A8E600]/18 text-[#3a5d02]")}>
            {problem ? <Scale size={16} /> : <BadgeCheck size={16} />}
          </span>
        </div>
        <ValuePanel
          label={check.rightSource}
          value={check.rightValue}
          docs={rightDocs}
          onOpenDoc={onOpenDoc}
          highlight={resolvedPerson && check.resolutionChoice === "right"}
          dim={resolvedPerson && check.resolutionChoice === "left"}
        />
      </div>
      )}

      {check.kind === "duplicate" && dupDocs.length > 0 && (
        <div className="mb-3 space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-brand-slate/55">Identical copies — keep one, delete the rest</div>
          {dupDocs.map((d, i) => {
            const keeper = i === 0;
            const kb = d.sizeBytes ? `${(d.sizeBytes / 1024).toFixed(0)} KB` : "";
            return (
              <div key={d.id} className={cn(
                "glass rounded-xl p-2.5 flex items-center gap-2.5 flex-wrap",
                keeper ? "ring-1 ring-[#A8E600]/50" : "border-[#F07867]/25"
              )}>
                <FileText size={14} className={keeper ? "text-[#3a5d02]" : "text-[#8f3427]"} />
                <button
                  className="font-medium text-[12px] text-brand-ink underline decoration-dotted underline-offset-2 hover:text-[#064E50] text-left min-w-0 truncate max-w-[240px]"
                  onClick={() => onOpenDoc(d.id)}
                  title="Open this document"
                >
                  {d.fileName}
                </button>
                <span className="text-[10.5px] text-brand-slate/55">{kb} · uploaded {new Date(d.uploadedAt).toLocaleDateString()}</span>
                <div className="ml-auto flex items-center gap-2">
                  {keeper ? (
                    <Badge tone="lime"><Check size={11} /> Keeping this one (first uploaded)</Badge>
                  ) : (
                    <>
                      <Badge tone="coral">Identical copy</Badge>
                      <Button size="sm" variant="glass" onClick={() => onDeleteCopy(d.id, d.fileName)}>
                        <Trash2 size={12} /> Delete this copy
                      </Button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
          {dupRemovable.length > 1 && (
            <div>
              <Button size="sm" variant="teal" onClick={() => onKeepFirst(dupRemovable.map((d) => d.id), dupKeeper.fileName)}>
                <Check size={13} /> Keep “{dupKeeper.fileName}”, delete the {dupRemovable.length} copies
              </Button>
            </div>
          )}
          <p className="text-[11px] text-brand-slate/60 leading-snug">
            Deleting a copy removes it from the engine and supersedes any figures already approved from it (they stay visible in the audit trail). When a single copy remains, this check clears automatically.
          </p>
        </div>
      )}

      <p className="text-[12px] text-brand-slate/80 leading-relaxed mb-3">{check.explanation}</p>

      {resolvedPerson && (
        <div className="glass rounded-xl p-3 mb-3 text-[12px] flex items-start gap-2">
          <History size={13} className="text-[#12C7C4] mt-0.5 shrink-0" />
          <div className="min-w-0">
            <span className="font-semibold text-brand-ink">
              {check.resolutionChoice === "left" ? `Kept “${check.leftSource}”` : check.resolutionChoice === "right" ? `Kept “${check.rightSource}”` : "Investigation note"}
            </span>
            <span className="text-brand-slate/60"> · {new Date(check.resolvedAt ?? Date.now()).toLocaleString()}</span>
            {check.resolutionNote && <div className="text-brand-slate/75 mt-0.5 leading-snug">“{check.resolutionNote}”</div>}
          </div>
        </div>
      )}

      {noteUI}

      {check.status !== "match" && (
        <div className="flex items-center gap-2 flex-wrap pt-1">
          {check.kind === "duplicate" ? (
            <span className="text-[11.5px] text-brand-slate/65">Manage the copies above — deleting from here updates dashboards immediately. You can also review the copy in Data &amp; Evidence.</span>
          ) : resolvedPerson ? (
            <>
              <Button variant="ghost" size="sm" onClick={onStartNote}>
                <MessageSquareText size={13} /> {check.resolutionNote ? "Edit note" : "Add note"}
              </Button>
              <Button variant="ghost" size="sm" onClick={onClear}>
                <RotateCcw size={13} /> Clear decision
              </Button>
            </>
          ) : (
            <>
              <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-brand-slate/55 mr-1">Decide which source is right:</span>
              <Button size="sm" onClick={() => onResolve("left", check.rightDocIds)}>
                <BadgeCheck size={13} /> Keep {check.leftSource}
              </Button>
              <Button size="sm" variant="teal" onClick={() => onResolve("right", check.leftDocIds)}>
                <BadgeCheck size={13} /> Keep {check.rightSource}
              </Button>
              <Button variant="glass" size="sm" onClick={onStartNote}>
                <MessageSquareText size={13} /> Investigate &amp; note
              </Button>
            </>
          )}
        </div>
      )}

      {check.status === "match" && (
        <div className="flex items-center gap-2 text-[11.5px] text-brand-slate/60">
          <ArrowLeftRight size={12} className="text-[#38B84A]" />
          Independent sources corroborate — no action needed.
        </div>
      )}
    </GlassCard>
  );
}

function ValuePanel({
  label,
  value,
  docs,
  onOpenDoc,
  highlight,
  dim,
}: {
  label: string;
  value: string;
  docs: CompanyDoc[];
  onOpenDoc: (id: string) => void;
  highlight?: boolean;
  dim?: boolean;
}) {
  return (
    <div className={cn(
      "rounded-2xl border p-3.5 min-w-0",
      highlight ? "border-[#38B84A]/50 bg-[#A8E600]/8" : dim ? "border-[#064E50]/8 bg-[#064E50]/3" : "border-[#064E50]/12 bg-white/45"
    )}>
      <div className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-brand-slate/60 mb-1 truncate">{label}</div>
      <div className={cn("num-tabular font-heading font-bold text-[17px] leading-none", dim ? "text-brand-slate/45 line-through decoration-[#F07867]/40" : "text-brand-ink")}>{value}</div>
      <div className="flex flex-wrap gap-1 mt-2.5">
        {docs.map((d) => (
          <button
            key={d.id}
            onClick={() => onOpenDoc(d.id)}
            className="inline-flex items-center gap-1 rounded-full px-2 h-[20px] text-[10px] font-semibold bg-[#064E50]/8 text-[#064E50]/85 hover:bg-[#064E50]/15 transition-colors"
            title={`${d.fileName} — open details`}
          >
            <FileText size={9.5} />
            <span className="truncate max-w-[140px]">{d.fileName}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function NoteBox({ onSave, onCancel }: { onSave: (note: string) => void; onCancel: () => void }) {
  const [text, setText] = useState("");
  return (
    <div className="glass rounded-xl p-3.5 mb-2">
      <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-brand-slate/60 mb-1.5">Investigation note (goes on the audit trail)</div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={2}
        placeholder="e.g. Physically inspected the meter on 12 Sep; register reading was visually confirmed. Bill likely includes a correction from last month."
        className="w-full rounded-xl border border-[#064E50]/15 bg-white/70 px-3 py-2 text-[12.5px] text-brand-ink placeholder:text-brand-slate/40 focus:outline-none focus:border-[#12C7C4] focus:ring-2 focus:ring-[#12C7C4]/20 resize-none"
      />
      <div className="flex justify-end gap-2 mt-2">
        <Button variant="ghost" size="sm" onClick={onCancel}>Cancel</Button>
        <Button size="sm" disabled={!text.trim()} onClick={() => onSave(text.trim())}>
          <BadgeCheck size={13} /> Save note
        </Button>
      </div>
    </div>
  );
}

function FilterChip({ active, onClick, label, count }: { active: boolean; onClick: () => void; label: string; count: number }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "h-8 px-3 rounded-full text-[12px] font-semibold inline-flex items-center gap-1.5 border transition-all",
        active ? "bg-[#064E50] text-white border-[#064E50] shadow-[0_6px_14px_-6px_rgba(6,78,80,.5)]" : "glass text-brand-slate/80 border-white/50 hover:bg-white/70"
      )}
    >
      {label}
      <span className={cn("num-tabular text-[10.5px] px-1.5 rounded-full", active ? "bg-white/20" : "bg-[#064E50]/10")}>{count}</span>
    </button>
  );
}

/* ---------------------------- helpers ---------------------------- */
/** Checks that genuinely need a human decision (engine marks resolved ones separately). */
function isProblem(c: ReconciliationCheck): boolean {
  return c.status === "mismatch" || c.status === "duplicate";
}

/** Records from the losing side that carry the check's metric+month. */
function losingRecords(companyId: string, check: ReconciliationCheck, losingDocIds: string[], allRecords: OperationalRecord[]): OperationalRecord[] {
  if (!losingDocIds.length) return [];
  const metric = metricOfCheck(check.id);
  if (!metric) return [];
  const docSet = new Set(losingDocIds);
  return allRecords.filter(
    (r) =>
      r.companyId === companyId &&
      r.status === "approved" &&
      r.metric === metric &&
      r.month === check.month &&
      r.sourceDocIds.some((id) => docSet.has(id))
  );
}

/** checkId = `${kind}:${month}:${metricPart}` — map metricPart back to the record metric. */
function metricOfCheck(checkId: string): string | null {
  const id = checkId.startsWith("duplicate:") ? null : checkId;
  if (!id) return null;
  const parts = id.split(":");
  if (parts.length < 3) return null;
  const part = parts.slice(2).join(":");
  if (part === "kwh") return "electricity.grid_kwh";
  if (part === "diesel") return "fuel.diesel_l";
  return part; // e.g. waste.organic_t is already a metric id
}
