"use client";

/*
 * People & Accountability — the human layer of the architecture.
 * 9 professional roles → team roster → RACI matrix → the work queue.
 * Insights materialise as tasks here; assignment + completion are audited
 * (Business Evidence → People & Responsibility → Action & Outcomes).
 */
import { useMemo, useState } from "react";
import {
  ArrowRight,
  CircleCheck,
  ClipboardSignature,
  ListTodo,
  Plus,
  UserPlus,
  Users,
} from "lucide-react";
import { PageTitle, Badge, Button, GlassCard, SectionHeader, Stat, EmptyState, cn } from "@/components/ui/primitives";
import { Field, Input, Select } from "@/components/ui/forms";
import { useStore, useCurrentCompany, useCompanyTeam, useCompanyResponsibilities, useCompanyTasks } from "@/lib/store";
import { ROLES, roleLabel, RESP_TEMPLATE, memberLabel } from "@/lib/roles";
import { taskCountByRole, completedTasks } from "@/lib/calc/queue";
import type { RoleId, TeamMember } from "@/lib/domain";

const TASK_KIND_LABEL: Record<string, string> = {
  review: "Review",
  reconcile: "Reconcile",
  "missing-data": "Missing data",
  "factor-gap": "Factor gap",
  "dq-low": "Low data quality",
  regulatory: "Regulatory",
  insight: "Insight → action",
  "scope3-gap": "Scope 3 gap",
  "supplier-request": "Supplier request",
  "investee-request": "Investee request",
};

function roleOf(m?: TeamMember): string {
  return m ? roleLabel(m.role) : "—";
}

export default function PeoplePage() {
  const company = useCurrentCompany();
  const hydrated = useStore((s) => s.hydrated);
  const team = useCompanyTeam();
  const responsibilities = useCompanyResponsibilities();
  const tasks = useCompanyTasks();
  const addTeamMember = useStore((s) => s.addTeamMember);
  const removeTeamMember = useStore((s) => s.removeTeamMember);
  const upsertResponsibility = useStore((s) => s.upsertResponsibility);
  const updateTask = useStore((s) => s.updateTask);
  const completeTask = useStore((s) => s.completeTask);

  const [memberOpen, setMemberOpen] = useState(false);
  const [name, setName] = useState("");
  const [role, setRole] = useState<RoleId>("facility-owner");

  const openQueue = useMemo(() => tasks.filter((t) => !t.done), [tasks]);
  const doneQueue = useMemo(() => completedTasks(tasks), [tasks]);
  const byRole = useMemo(() => taskCountByRole(tasks), [tasks]);

  if (!hydrated || !company) return null;
  const membersWithRole = (r: RoleId) => team.filter((m) => m.role === r);

  return (
    <div className="space-y-6">
      <PageTitle
        title="People & Accountability"
        subtitle="Sustainability outcomes need owners. Role mandates, a RACI matrix and the live work queue — every assignment and completion is audited."
        actions={
          <Button size="sm" variant="glass" onClick={() => setMemberOpen((v) => !v)}>
            <UserPlus size={14} /> Add team member
          </Button>
        }
      />

      {memberOpen && (
        <GlassCard>
          <SectionHeader title="Add team member" subtitle="Roles map to responsibilities and the workspace navigation (people layer prototype affordance)." icon={<UserPlus size={16} />} />
          <div className="grid md:grid-cols-3 gap-3">
            <Field label="Full name" required>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Rusununguko Madzara" />
            </Field>
            <Field label="Role" required>
              <Select value={role} onChange={(e) => setRole(e.target.value as RoleId)}>
                {ROLES.map((r) => (
                  <option key={r.id} value={r.id}>{r.label} — {r.dept}</option>
                ))}
              </Select>
            </Field>
            <div className="flex items-end gap-2">
              <Button
                disabled={!name.trim()}
                onClick={() => {
                  addTeamMember({ companyId: company.id, name: name.trim(), role, dept: ROLES.find((r) => r.id === role)?.dept, isDemo: false });
                  setName("");
                  setMemberOpen(false);
                }}
              >
                <Plus size={13} /> Add member
              </Button>
              <Button variant="ghost" onClick={() => setMemberOpen(false)}>Cancel</Button>
            </div>
          </div>
        </GlassCard>
      )}

      {/* stats */}
      <div className="grid md:grid-cols-4 gap-4">
        <Stat icon={<Users size={15} />} label="Team roster" value={String(team.length)} tone="turq" foot="named accountable people" />
        <Stat icon={<ClipboardSignature size={15} />} label="Responsibilities" value={String(responsibilities.length)} tone="lime" foot="RACI rows live" />
        <Stat icon={<ListTodo size={15} />} label="Open tasks" value={String(openQueue.length)} tone="amber" foot={`${tasks.length} raised in total`} />
        <Stat icon={<CircleCheck size={15} />} label="Completed outcomes" value={String(doneQueue.length)} tone="teal" foot="audited on completion" />
      </div>

      {/* ---------------- team + workload ---------------- */}
      <div className="grid lg:grid-cols-3 gap-4">
        <GlassCard className="lg:col-span-2">
          <SectionHeader
            title="Team roster & workload"
            subtitle="Open tasks per suggested role; assignment closes the loop between insight and owner."
            icon={<Users size={16} />}
          />
          {team.length === 0 ? (
            <p className="text-[12.5px] text-brand-slate/70">No team members yet — add roles to distribute the work.</p>
          ) : (
            <div className="space-y-2">
              {team.map((m) => (
                <div key={m.id} className="flex items-center gap-3 rounded-xl bg-white/55 border border-white/60 px-3.5 py-2.5">
                  <span className="h-9 w-9 rounded-full bg-[linear-gradient(135deg,#12C7C4,#0AA39F)] flex items-center justify-center text-white text-[11px] font-bold shrink-0">
                    {m.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-semibold text-brand-ink">{m.name}</div>
                    <div className="text-[11px] text-brand-slate/60">{roleLabel(m.role)} · {m.dept ?? roleLabel(m.role)}{m.isDemo ? " · demo (labelled)" : ""}</div>
                  </div>
                  <Badge tone={(byRole[m.role] ?? 0) > 0 ? "amber" : "outline"}>
                    {byRole[m.role] ?? 0} open {((byRole[m.role] ?? 0) === 1 ? "task" : "tasks")}
                  </Badge>
                  <Button size="sm" variant="ghost" onClick={() => removeTeamMember(m.id)} title="Remove member (assignments fall back to unassigned)">
                    Remove
                  </Button>
                </div>
              ))}
            </div>
          )}
        </GlassCard>

        <GlassCard>
          <SectionHeader
            title="Role reference"
            subtitle="Which role owns what — used to suggest task owners."
            icon={<ClipboardSignature size={16} />}
          />
          <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
            {ROLES.map((r) => (
              <div key={r.id} className="rounded-xl bg-white/50 border border-white/55 px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-brand-ink">{r.label}</span>
                  <span className="text-[10px] text-brand-slate/55">{membersWithRole(r.id).length} on team</span>
                </div>
                <p className="text-[10.5px] text-brand-slate/65 leading-snug mt-0.5">{r.mandate}</p>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>

      {/* ---------------- RACI ---------------- */}
      <GlassCard padded={false} className="overflow-hidden">
        <div className="p-5 pb-3">
          <SectionHeader
            title="Responsibility matrix (RACI)"
            subtitle="Responsible (owner) · Reviewer · Approval authority. Changes are audited against the current evidence base."
            icon={<ListTodo size={16} />}
            className="mb-0"
          />
        </div>
        <div className="border-t border-white/50">
          {responsibilities.length === 0 ? (
            <div className="p-5 space-y-3">
              <EmptyState
                icon={<ClipboardSignature size={22} />}
                title="No responsibilities yet"
                body="The template below covers utilities sign-off, factor verification, instrument evidence checks, screening review, treatment evidence, supplier cycles and the regulatory register."
                action={
                  <Button
                    onClick={() => {
                      /* seed from template */
                      for (const t of RESP_TEMPLATE) {
                        upsertResponsibility({
                          id: `resp-${Math.random().toString(36).slice(2, 8)}`,
                          companyId: company.id,
                          task: t.task,
                          supportDept: t.supportDept,
                          status: "open",
                          createdAt: Date.now(),
                        });
                      }
                    }}
                  >
                    <Plus size={14} /> Seed from template
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="divide-y divide-white/40">
              {responsibilities.map((r, idx) => (
                <div key={r.id} className="px-5 py-3 grid md:grid-cols-[1fr_180px_170px_170px_130px] gap-3 items-start hover:bg-white/30">
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-semibold text-brand-ink leading-snug">{r.task}</div>
                    <div className="text-[10.5px] text-brand-slate/55 mt-0.5">
                      {RESP_TEMPLATE.find((t) => t.task === r.task)?.cadence ?? "—"}{r.supportDept ? ` · support: ${r.supportDept}` : ""}
                    </div>
                  </div>
                  <Field label="Owner (R)">
                    <Select
                      value={r.ownerMemberId ?? ""}
                      onChange={(e) => upsertResponsibility({ ...r, ownerMemberId: e.target.value || undefined })}
                      className="!h-9 !text-[11.5px]"
                    >
                      <option value="">Unassigned</option>
                      {team.map((m) => (
                        <option key={m.id} value={m.id}>{m.name} · {roleOf(m)}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Reviewer">
                    <Select
                      value={r.reviewerMemberId ?? ""}
                      onChange={(e) => upsertResponsibility({ ...r, reviewerMemberId: e.target.value || undefined, approverMemberId: r.approverMemberId })}
                      className="!h-9 !text-[11.5px]"
                    >
                      <option value="">—</option>
                      {team.filter((m) => m.id !== r.ownerMemberId).map((m) => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Approver (A)">
                    <Select
                      value={r.approverMemberId ?? ""}
                      onChange={(e) => upsertResponsibility({ ...r, approverMemberId: e.target.value || undefined })}
                      className="!h-9 !text-[11.5px]"
                    >
                      <option value="">—</option>
                      {team.filter((m) => m.id !== r.ownerMemberId).map((m) => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Status">
                    <Select
                      value={r.status}
                      onChange={(e) => upsertResponsibility({ ...r, status: e.target.value as (typeof r)["status"] })}
                      className="!h-9 !text-[11.5px]"
                    >
                      <option value="open">Open</option>
                      <option value="in-progress">In progress</option>
                      <option value="done">Done</option>
                    </Select>
                  </Field>
                </div>
              ))}
            </div>
          )}
        </div>
      </GlassCard>

      {/* ---------------- work queue ---------------- */}
      <GlassCard padded={false} className="overflow-hidden">
        <div className="p-5 pb-3">
          <SectionHeader
            title="Work queue"
            subtitle="Raised by insights, gaps and regulatory events. Assign an owner, do the work at the deep link, mark it complete — the outcome lands in the audit trail and downstream reports."
            icon={<ArrowRight size={16} />}
            className="mb-0"
          />
        </div>
        <div className="border-t border-white/50">
          {tasks.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<ListTodo size={22} />}
                title="Queue is clear"
                body="Insight engine has nothing to assign. Materialise insight tasks from the Overview workspace or review the derived opportunities."
              />
            </div>
          ) : (
            <div className="divide-y divide-white/40">
              {openQueue.map((t) => (
                <div key={t.id} className="px-5 py-3 flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge tone={t.severity === 1 ? "coral" : t.severity === 2 ? "amber" : "outline"}>
                        {t.severity === 1 ? "P1" : t.severity === 2 ? "P2" : "P3"} · {TASK_KIND_LABEL[t.kind]}
                      </Badge>
                      {t.suggestedRole && <Badge tone="turq">suggested: {roleLabel(t.suggestedRole)}</Badge>}
                    </div>
                    <div className="text-[13px] font-semibold text-brand-ink mt-1">{t.title}</div>
                    <p className="text-[11.5px] text-brand-slate/70 leading-snug mt-0.5 max-w-[860px]">{t.detail}</p>
                    <div className="text-[10.5px] text-brand-slate/50 mt-1">raised {new Date(t.createdAt).toLocaleString()}{t.sourceRef ? ` · ref ${t.sourceRef}` : ""}</div>
                  </div>
                  <div className="flex items-end gap-2">
                    <Field label="Assign to">
                      <Select
                        value={t.ownerMemberId ?? ""}
                        onChange={(e) => updateTask(t.id, { ownerMemberId: e.target.value || undefined })}
                        className="!h-9 !text-[11.5px]"
                      >
                        <option value="">Unassigned</option>
                        {team.map((m) => (
                          <option key={m.id} value={m.id}>{m.name} · {roleOf(m)}</option>
                        ))}
                      </Select>
                    </Field>
                    <Button size="sm" variant="glass" onClick={() => window.open(t.href, "_self")}>
                      Do the work <ArrowRight size={12} />
                    </Button>
                    <Button size="sm" variant="teal" disabled={!t.ownerMemberId} onClick={() => completeTask(t.id)}>
                      <CircleCheck size={13} /> Complete
                    </Button>
                  </div>
                </div>
              ))}
              {doneQueue.length > 0 && (
                <div className="px-5 py-3">
                  <div className="text-[11.5px] font-bold uppercase tracking-[0.07em] text-brand-slate/55 mb-2">Completed (tracked outcomes)</div>
                  <div className="space-y-1">
                    {doneQueue.slice(0, 8).map((t) => (
                      <div key={t.id} className="flex items-center gap-2 text-[11.5px] text-brand-slate/70">
                        <CircleCheck size={13} className="text-[#38B84A]" />
                        <span className="text-brand-ink font-medium">{t.title}</span>
                        <span>→ {t.ownerMemberId ? memberLabel(team, t.ownerMemberId) : "unassigned completion"}</span>
                        <span className="ml-auto text-[10px]">{new Date(taskDoneAt(t.title)).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </GlassCard>

      {/* persona note (acceptance aid) */}
      <p className="text-[11px] text-brand-slate/60 max-w-[860px]">
        Prototype affordance: the rail&apos;s role picker simulates a role-based workspace (e.g. pick
        <b> Facility / Energy Manager</b> to see their scoped navigation). In production these are named logins.
      </p>
    </div>
  );
}

/* helper: completion time comes from the audit trail (single source) */
function taskDoneAt(title: string): number {
  const events = useStore.getState().audit;
  const hit = [...events].reverse().find((e) => e.kind === "task-done" && e.message === `Task completed: ${title}`);
  return hit?.at ?? Date.now();
}
