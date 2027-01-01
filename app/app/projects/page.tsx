"use client";

/*
 * Actions & Projects — kanban of converted opportunities + manual actions.
 * Status evolves proposed → in-planning → approved → in-progress → done,
 * with an audit trail entry for every move. Capex/savings figures persist
 * from the opportunity (or manual entry) and are labelled as estimates.
 */
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Hammer,
  ListChecks,
  Plus,
  Rocket,
  Trash2,
} from "lucide-react";
import { PageTitle, Badge, Button, GlassCard, EmptyState, Stat, cn } from "@/components/ui/primitives";
import { Drawer, Modal } from "@/components/ui/overlay";
import { Field, Input, Select } from "@/components/ui/forms";
import { useStore, uid } from "@/lib/store";
import { fmtMoney, fmtNum } from "@/lib/format";
import type { Project } from "@/lib/domain";

const COLUMNS: Array<{ status: Project["status"]; label: string; hint: string }> = [
  { status: "proposed", label: "Proposed", hint: "from the opportunity engine or manual entry" },
  { status: "in-planning", label: "In planning", hint: "quotes, designs, permits" },
  { status: "approved", label: "Approved", hint: "board/owner sign-off recorded" },
  { status: "in-progress", label: "In progress", hint: "on site" },
  { status: "done", label: "Done", hint: "commissioned & verified" },
];

const CATEGORY_BADGE: Record<string, string> = {
  energy: "#F4B740",
  water: "#12C7C4",
  waste: "#A8E600",
  materials: "#38B84A",
  logistics: "#5c7a7c",
  process: "#064E50",
};

export default function ProjectsPage() {
  const router = useRouter();
  const company = useStore((s) => s.companies.find((c) => c.id === s.currentCompanyId) ?? null);
  const hydrated = useStore((s) => s.hydrated);
  const demoMode = useStore((s) => s.demoMode);
  const projects = useStore((s) => s.projects);
  const opportunities = useStore((s) => s.opportunities);
  const updateProject = useStore((s) => s.updateProject);
  const addProject = useStore((s) => s.addProject);
  const removeProject = useStore((s) => s.removeProject);
  const toast = useStore((s) => s.toast);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    if (hydrated && !company) router.replace("/onboarding?mode=workspace");
  }, [hydrated, company, router]);

  if (!hydrated || !company) return null;

  const mine = projects.filter((p) => p.companyId === company.id);
  const active = mine.find((p) => p.id === activeId) ?? null;
  const symbol = company.currencySymbol ?? "$";

  const capexTotal = mine.reduce((s, p) => s + p.capex, 0);
  const savingTotal = mine.reduce((s, p) => s + p.annualSaving, 0);
  const co2Total = mine.reduce((s, p) => s + (p.co2AvoidedT ?? 0), 0);
  const inProgress = mine.filter((p) => p.status === "in-progress" || p.status === "approved").length;

  return (
    <div>
      <PageTitle
        title="Actions & Projects"
        subtitle="Improvement projects move from opportunity to delivery. Statuses are edited here and every move lands in the audit trail — nothing changes silently."
        actions={
          <div className="flex items-center gap-2">
            <Badge tone={demoMode ? "amber" : "lime"}>{demoMode ? "Demo data — synthetic" : "Approved data"}</Badge>
            <Button size="sm" onClick={() => setModalOpen(true)}>
              <Plus size={14} /> New action
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <Stat icon={<ListChecks size={15} />} label="Projects" value={String(mine.length)} foot={`${inProgress} approved/in delivery`} tone="turq" />
        <Stat icon={<Rocket size={15} />} label="Committed capex" value={fmtMoney(capexTotal, symbol)} foot="sum of project budgets" tone="amber" />
        <Stat icon={<CheckCircle2 size={15} />} label="Modelled benefit" value={fmtMoney(savingTotal, symbol)} unit="/yr" foot="estimates carried from cases" tone="lime" />
        <Stat icon={<Hammer size={15} />} label="CO2e avoided" value={fmtNum(co2Total, 1)} unit="t/yr" foot="if all complete as modelled" tone="teal" />
      </div>

      {mine.length === 0 ? (
        <EmptyState
          icon={<ListChecks size={22} />}
          title="No actions yet"
          body="Open an opportunity in the simulator and convert it, or create an action manually. Everything keeps its estimate labels until real quotes arrive."
          action={<Button onClick={() => router.push("/app/opportunities")}><Rocket size={15} /> Browse Opportunities</Button>}
        />
      ) : (
        <div className="grid md:grid-cols-3 xl:grid-cols-5 gap-3 items-start">
          {COLUMNS.map((col) => {
            const cards = mine.filter((p) => p.status === col.status);
            return (
              <div key={col.status} className="glass rounded-2xl p-3 min-h-[180px]">
                <div className="flex items-center gap-2 mb-2">
                  <span className={cn("h-2 w-2 rounded-full", col.status === "done" ? "bg-[#38B84A]" : col.status === "in-progress" ? "bg-[#12C7C4]" : col.status === "approved" ? "bg-[#A8E600]" : "bg-[#064E50]/40")} />
                  <span className="font-heading font-semibold text-[12.5px] text-brand-ink">{col.label}</span>
                  <span className="ml-auto num-tabular text-[10.5px] text-brand-slate/60 font-semibold">{cards.length}</span>
                </div>
                <div className="text-[10px] text-brand-slate/55 mb-2.5 leading-snug">{col.hint}</div>
                <div className="space-y-2">
                  {cards.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setActiveId(p.id)}
                      className="w-full text-left rounded-xl border border-[#064E50]/10 bg-white/55 hover:bg-white/80 transition-all px-3 py-2.5 group"
                    >
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="h-1.5 w-1.5 rounded-full shrink-0" style={{ background: CATEGORY_BADGE[p.category] ?? "#064E50" }} />
                        <span className="text-[9.5px] font-bold uppercase tracking-[0.05em] text-brand-slate/60">{p.category}</span>
                      </div>
                      <div className="text-[12px] font-semibold text-brand-ink leading-snug group-hover:text-brand-deep">{p.title}</div>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span className="num-tabular text-[10.5px] text-brand-slate/70">{fmtMoney(p.capex, symbol)} capex</span>
                        {p.annualSaving > 0 && <span className="num-tabular text-[10.5px] text-[#2e7d0b] font-semibold">{fmtMoney(p.annualSaving, symbol)}/yr</span>}
                      </div>
                    </button>
                  ))}
                  {cards.length === 0 && <div className="text-[10.5px] text-brand-slate/40 italic">empty</div>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* detail drawer */}
      <Drawer
        open={!!active}
        onClose={() => setActiveId(null)}
        title={active?.title ?? ""}
        subtitle={active ? `${active.category} · created ${new Date(active.createdAt).toLocaleDateString()}` : ""}
        footer={
          active && (
            <div className="w-full flex items-center justify-between gap-2 flex-wrap">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  removeProject(active.id);
                  toast({ title: "Project removed", body: `${active.title} was removed (opportunities stay available).`, tone: "info" });
                  setActiveId(null);
                }}
              >
                <Trash2 size={13} /> Remove
              </Button>
              <div className="flex gap-2">
                <Button
                  variant="glass"
                  size="sm"
                  disabled={active.status === "proposed"}
                  onClick={() => setStatus(active, -1)}
                >
                  <ArrowLeft size={13} /> Back
                </Button>
                <Button size="sm" disabled={active.status === "done"} onClick={() => setStatus(active, 1)}>
                  Advance <ArrowRight size={13} />
                </Button>
              </div>
            </div>
          )
        }
      >
        {active && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-[#064E50]/12 bg-white/45 px-3.5 py-2.5">
                <div className="text-[10px] font-bold uppercase tracking-[0.05em] text-brand-slate/65">Capex</div>
                <div className="num-tabular font-heading font-bold text-[16px] text-brand-ink">{fmtMoney(active.capex, symbol)}</div>
              </div>
              <div className="rounded-xl border border-[#064E50]/12 bg-white/45 px-3.5 py-2.5">
                <div className="text-[10px] font-bold uppercase tracking-[0.05em] text-brand-slate/65">Modelled benefit</div>
                <div className="num-tabular font-heading font-bold text-[16px] text-[#2e7d0b]">{fmtMoney(active.annualSaving, symbol)}/yr</div>
              </div>
              <div className="rounded-xl border border-[#064E50]/12 bg-white/45 px-3.5 py-2.5">
                <div className="text-[10px] font-bold uppercase tracking-[0.05em] text-brand-slate/65">CO2e avoided</div>
                <div className="num-tabular font-heading font-bold text-[16px] text-brand-ink">{active.co2AvoidedT !== undefined ? `${fmtNum(active.co2AvoidedT, 1)} t` : "—"}</div>
              </div>
              <div className="rounded-xl border border-[#064E50]/12 bg-white/45 px-3.5 py-2.5">
                <div className="text-[10px] font-bold uppercase tracking-[0.05em] text-brand-slate/65">Payback</div>
                <div className="num-tabular font-heading font-bold text-[16px] text-brand-ink">{active.paybackYears && active.paybackYears > 0 ? `${Math.round(active.paybackYears * 12)} mo` : "—"}</div>
              </div>
            </div>

            {(() => {
              const src = opportunities.find((o) => o.id === active.opportunityId);
              if (!src) return null;
              return (
                <div className="glass rounded-2xl p-3.5 text-[11.5px] text-brand-slate/80 leading-snug">
                  <div className="font-bold text-brand-ink text-[12px] mb-1">From opportunity “{src.title}”</div>
                  {src.missingInfo.length > 0 && (
                    <div className="text-[#7a5205]/90">Carried flags: {src.missingInfo.join(" · ")}</div>
                  )}
                </div>
              );
            })()}

            <div className="rounded-xl border border-[#064E50]/12 bg-white/45 p-3.5">
              {active.notes && <div className="text-[11.5px] text-brand-slate/75 leading-snug">{active.notes}</div>}
              <Badge tone="outline" className="mt-2">figures are modelled estimates until real quotes are attached</Badge>
            </div>
          </div>
        )}
      </Drawer>

      {/* new action modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New action">
        <p className="text-[11.5px] text-brand-slate/70 leading-snug -mt-2 mb-4">Manual projects keep the honesty contract: label estimates, verify with quotes.</p>
        <NewProjectForm
          onSubmit={(p) => {
            addProject(p);
            setModalOpen(false);
            toast({ title: "Action created", body: `${p.title} starts in "Proposed".`, tone: "success" });
          }}
        />
      </Modal>
    </div>
  );

  function setStatus(p: Project, dir: 1 | -1) {
    const idx = COLUMNS.findIndex((c) => c.status === p.status);
    const next = COLUMNS[Math.min(COLUMNS.length - 1, Math.max(0, idx + dir))];
    if (!next || next.status === p.status) return;
    updateProject(p.id, { status: next.status });
    toast({ title: `Moved to “${next.label}”`, body: "Status change recorded in the audit trail.", tone: "info" });
  }
}

function NewProjectForm({ onSubmit }: { onSubmit: (p: Project) => void }) {
  const company = useStore((s) => s.companies.find((c) => c.id === s.currentCompanyId) ?? null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("waste");
  const [capex, setCapex] = useState("");
  const [saving, setSaving] = useState("");
  const [targetStart, setTargetStart] = useState("");

  return (
    <div>
      <Field label="Title">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Replace braziers with induction heaters" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Category">
          <Select value={category} onChange={(e) => setCategory(e.target.value)}>
            {Object.keys(CATEGORY_BADGE).map((c) => (
              <option key={c} value={c}>
                {c.charAt(0).toUpperCase() + c.slice(1)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Target start (optional)">
          <Input type="date" value={targetStart} onChange={(e) => setTargetStart(e.target.value)} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Capex estimate" hint={company?.currencySymbol ?? "$"}>
          <Input type="number" min={0} value={capex} onChange={(e) => setCapex(e.target.value)} placeholder="0" />
        </Field>
        <Field label="Modelled benefit /year" hint={company?.currencySymbol ?? "$"}>
          <Input type="number" min={0} value={saving} onChange={(e) => setSaving(e.target.value)} placeholder="0" />
        </Field>
      </div>
      <p className="text-[11px] text-brand-slate/60 leading-snug">
        Estimates only — the audit trail records that these are modelled figures, not quoted prices.
      </p>
      <div className="flex justify-end gap-2 pt-1">
        <Button onClick={() => onSubmit({
          id: uid(),
          companyId: company?.id ?? "",
          title: title.trim(),
          category,
          status: "proposed",
          capex: Number(capex) || 0,
          annualSaving: Number(saving) || 0,
          createdAt: Date.now(),
          targetStart: targetStart || undefined,
          notes: "Manual action; estimates until quotes arrive.",
        })} disabled={!title.trim()}>
          <Plus size={14} /> Create action
        </Button>
      </div>
    </div>
  );
}
