/* ============================================================================
 * Loop Alpha — Work queue: the assignment & outcome tracking spine
 *
 * Insights, gaps and regulatory events materialise into assignable TaskItems.
 * Every task is idempotent on its sourceRef (re-running never spams), carries
 * a suggested role, and can be assigned to a named team member in UI.
 * ========================================================================== */
import type { RoleId, TaskItem } from "@/lib/domain";
import { useStore } from "@/lib/store";
import { INSIGHT_SOURCE_PREFIX, type Insight } from "./insights";

export interface QueueRegTask {
  kind: "regulatory";
  title: string;
  detail: string;
  severity: 1 | 2 | 3;
  suggestedRole?: RoleId;
}

/** Materialise insight tasks (idempotent; safe to call on every derivation). */
export function ensureInsightTasks(companyId: string, insights: Insight[]): void {
  const s = useStore.getState();
  for (const ins of insights) {
    s.addTask({
      companyId,
      kind: ins.task.kind,
      title: ins.task.title,
      detail: ins.task.detail,
      href: ins.task.href,
      severity: ins.task.severity,
      suggestedRole: ins.task.suggestedRole,
      sourceRef: `${INSIGHT_SOURCE_PREFIX}${ins.id}`,
    });
  }
}

/** Materialise regulatory tasks (country change / framework reviews). */
export function ensureRegTasks(companyId: string, specs: QueueRegTask[]): void {
  const s = useStore.getState();
  specs.forEach((sp, i) => {
    s.addTask({
      companyId,
      kind: "regulatory",
      title: sp.title,
      detail: sp.detail,
      href: "/app/compliance",
      severity: sp.severity,
      suggestedRole: sp.suggestedRole ?? "compliance-officer",
      sourceRef: sp.title ? `reg:${sp.title}:${i}` : undefined,
    });
  });
}

export function openTasks(tasks: TaskItem[]): TaskItem[] {
  return tasks.filter((t) => !t.done);
}

export function tasksForSuggestedRole(tasks: TaskItem[], role: RoleId): TaskItem[] {
  return openTasks(tasks).filter((t) => t.suggestedRole === role);
}

export function taskCountByRole(tasks: TaskItem[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const t of openTasks(tasks)) {
    if (t.suggestedRole) out[t.suggestedRole] = (out[t.suggestedRole] ?? 0) + 1;
  }
  return out;
}

/* Outcome tracking: a task completed is an outcome only when the store audit
 * already recorded "task-done" — helpers below summarise those for reports. */
export function completedTasks(tasks: TaskItem[]): TaskItem[] {
  return tasks.filter((t) => t.done);
}
