/* ============================================================================
 * Loop Alpha — Central app store (zustand) + Dexie-backed persistence
 * ========================================================================== */
import { useMemo } from "react";
import { create } from "zustand";
import type {
  AuditEvent,
  CalculationRun,
  ChatMessage,
  Company,
  CompanyDoc,
  EnergyInstrument,
  ExtractedField,
  ExtractedRow,
  Investee,
  OperationalRecord,
  Opportunity,
  Portfolio,
  Project,
  ReconciliationCheck,
  RoleId,
  Scope3Category,
  Scope3Screening,
  TaskItem,
  TeamMember,
  ResponsibilityRow,
} from "./domain";
import type { FactorOverride } from "./calc/factors";
import { db, putFile, type FileRow, wipeAll } from "./db";

export function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface ReconResolution {
  checkId: string;
  choice: "left" | "right" | "note";
  note?: string;
  at: number;
  recordOverrides?: Array<{ recordId: string; newValue: number }>;
  /** Losing-source record ids to mark superseded (not deleted — audit trail). */
  supersedeRecordIds?: string[];
}

interface RootState {
  hydrated: boolean;
  companies: Company[];
  currentCompanyId: string | null;
  docs: CompanyDoc[];
  records: OperationalRecord[];
  audit: AuditEvent[];
  reconResolutions: ReconResolution[];
  opportunities: Opportunity[];
  projects: Project[];
  chat: ChatMessage[];
  demoMode: boolean;
  landingSeen: boolean;
  /* ---- intelligence expansion ---- */
  team: TeamMember[];
  responsibilities: ResponsibilityRow[];
  tasks: TaskItem[];
  instruments: EnergyInstrument[];
  screening: Scope3Screening[];
  calcRuns: CalculationRun[];
  portfolios: Portfolio[];
  investees: Investee[];
  factorOverrides: FactorOverride[];
  activePersona: RoleId | null;
  /* transient */
  toasts: Array<{ id: number; title: string; body?: string; tone: "success" | "info" | "warn" | "error" }>;
}

interface RootActions {
  bootstrap: () => Promise<void>;
  persist: () => void;
  toast: (t: { title: string; body?: string; tone: "success" | "info" | "warn" | "error" }) => void;
  dismissToast: (id: number) => void;
  addAudit: (e: Omit<AuditEvent, "id" | "at">) => void;

  addCompany: (c: Company) => void;
  updateCompany: (id: string, patch: Partial<Company>) => void;
  removeCompany: (id: string) => void;
  setCurrentCompany: (id: string | null) => void;

  addDoc: (doc: CompanyDoc, blob: Blob | null) => Promise<void>;
  addDocs: (docs: CompanyDoc[]) => void;
  updateDoc: (id: string, patch: Partial<CompanyDoc>) => void;
  removeDoc: (id: string) => void;
  approveDocRecords: (docId: string, records: Omit<OperationalRecord, "companyId" | "status" | "createdAt">[]) => void;

  addRecords: (records: OperationalRecord[]) => void;
  correctRecord: (recordId: string, newValue: number, reason: string) => void;
  rejectRecord: (recordId: string) => void;

  setReconResolution: (res: ReconResolution) => void;
  clearReconResolution: (checkId: string) => void;

  upsertOpportunity: (o: Opportunity) => void;
  convertOpportunity: (oppId: string, project: Project) => void;
  addProject: (p: Project) => void;
  updateProject: (id: string, patch: Partial<Project>) => void;
  removeProject: (id: string) => void;

  addChat: (m: ChatMessage) => void;
  clearChat: () => void;
  setDemoMode: (v: boolean) => void;
  setLandingSeen: (v: boolean) => void;
  resetAll: () => Promise<void>;

  /* ---- people & responsibility ---- */
  addTeamMember: (m: Omit<TeamMember, "id"> & { id?: string }) => string;
  removeTeamMember: (id: string) => void;
  upsertResponsibility: (row: ResponsibilityRow) => void;
  removeResponsibility: (id: string) => void;
  addTask: (t: Omit<TaskItem, "id" | "createdAt"> & { id?: string; createdAt?: number }) => string;
  updateTask: (id: string, patch: Partial<TaskItem>) => void;
  completeTask: (id: string) => void;
  /* ---- instruments / screening / runs ---- */
  addInstrument: (i: EnergyInstrument) => void;
  updateInstrument: (id: string, patch: Partial<EnergyInstrument>) => void;
  removeInstrument: (id: string) => void;
  setScreening: (s: Scope3Screening) => void;
  recordRun: (run: CalculationRun) => void;
  /* ---- institutional portfolios ---- */
  addPortfolio: (p: Portfolio) => string;
  removePortfolio: (id: string) => void;
  upsertInvestee: (i: Investee) => void;
  removeInvestee: (id: string) => void;
  /* ---- company-confirmed factor overrides ---- */
  addFactorOverride: (o: FactorOverride) => void;
  removeFactorOverride: (metric: string) => void;
  /* ---- role-based workspace (demo personas) ---- */
  setActivePersona: (r: RoleId | null) => void;
}

const PERSIST_DEBOUNCE_MS = 350;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function serialisable(s: RootState) {
  // Persist DATA only. Spreading the whole state would include action
  // functions, and Dexie's structured clone throws DataCloneError on
  // them — silently killing every save (loop-prevention: value index).
  return {
    companies: s.companies,
    currentCompanyId: s.currentCompanyId,
    docs: s.docs,
    records: s.records,
    audit: s.audit,
    reconResolutions: s.reconResolutions,
    opportunities: s.opportunities,
    projects: s.projects,
    chat: s.chat,
    demoMode: s.demoMode,
    landingSeen: s.landingSeen,
    team: s.team,
    responsibilities: s.responsibilities,
    tasks: s.tasks,
    instruments: s.instruments,
    screening: s.screening,
    calcRuns: s.calcRuns,
    portfolios: s.portfolios,
    investees: s.investees,
    factorOverrides: s.factorOverrides,
    activePersona: s.activePersona,
  };
}

export const useStore = create<RootState & RootActions>((set, get) => ({
  hydrated: false,
  companies: [],
  currentCompanyId: null,
  docs: [],
  records: [],
  audit: [],
  reconResolutions: [],
  opportunities: [],
  projects: [],
  chat: [],
  demoMode: false,
  landingSeen: false,
  toasts: [],
  team: [],
  responsibilities: [],
  tasks: [],
  instruments: [],
  screening: [],
  calcRuns: [],
  portfolios: [],
  investees: [],
  factorOverrides: [],
  activePersona: null,

  bootstrap: async () => {
    try {
      const row = await db.state.get("root");
      if (row?.state) {
        const saved = row.state as Partial<RootState>;
        set({ ...saved, hydrated: true });
      } else {
        set({ hydrated: true });
      }
    } catch {
      set({ hydrated: true });
    }
  },

  persist: () => {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      db.state
        .put({ id: "root", state: serialisable(get()), at: Date.now() })
        .catch((e) => console.warn("[LoopAlpha] persistence failed:", e instanceof Error ? e.message : e));
    }, PERSIST_DEBOUNCE_MS);
  },

  toast: (t) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    set((s) => ({ toasts: [...s.toasts, { ...t, id }] }));
    setTimeout(() => get().dismissToast(id), 6200);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  addAudit: (e) => {
    const ev: AuditEvent = { ...e, id: uid(), at: Date.now() };
    set((s) => ({ audit: [ev, ...s.audit].slice(0, 400) }));
    get().persist();
  },

  addCompany: (c) => {
    set((s) => ({ companies: [...s.companies, c], currentCompanyId: c.id }));
    get().persist();
  },
  updateCompany: (id, patch) => {
    set((s) => ({ companies: s.companies.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
    get().persist();
  },
  removeCompany: (id) => {
    set((s) => ({
      companies: s.companies.filter((c) => c.id !== id),
      currentCompanyId: s.currentCompanyId === id ? null : s.currentCompanyId,
      docs: s.docs.filter((d) => d.companyId !== id),
      records: s.records.filter((r) => r.companyId !== id),
      opportunities: s.opportunities.filter((o) => o.companyId !== id),
      projects: s.projects.filter((p) => p.companyId !== id),
    }));
    void wipeCompanyFiles(id);
    get().persist();
  },
  setCurrentCompany: (id) => {
    set({ currentCompanyId: id });
    get().persist();
  },

  addDocs: (docs) => {
    set((s) => ({ docs: [...s.docs, ...docs] }));
    get().persist();
  },
  addDoc: async (doc, blob) => {
    if (blob) {
      const row: FileRow = {
        id: doc.id,
        name: doc.fileName,
        mime: doc.mimeType,
        size: doc.sizeBytes,
        blob,
        at: Date.now(),
        companyId: doc.companyId,
      };
      await putFile(row);
    }
    return new Promise((resolve) => {
      set((s) => ({ docs: [...s.docs, doc] }), false);
      get().persist();
      resolve();
    });
  },
  updateDoc: (id, patch) => {
    set((s) => ({ docs: s.docs.map((d) => (d.id === id ? { ...d, ...patch } : d)) }));
    get().persist();
  },
  removeDoc: (id) => {
    set((s) => ({
      docs: s.docs.filter((d) => d.id !== id),
      records: s.records.map((r) => (r.sourceDocIds.includes(id) ? { ...r, status: "superseded" as const } : r)),
    }));
    void db.files.delete(id);
    get().persist();
  },
  approveDocRecords: (docId, records) => {
    const companyId = (records[0] as { companyId?: string })?.companyId ?? get().currentCompanyId ?? "";
    const newIds = new Set(records.map((r) => r.id));
    const full: OperationalRecord[] = records.map((r) => ({
      ...r,
      companyId,
      status: "approved",
      createdAt: Date.now(),
      approvedAt: Date.now(),
    }));
    set((s) => ({
      records: [...s.records.filter((x) => !newIds.has(x.id)), ...full],
      docs: s.docs.map((d) => (d.id === docId ? { ...d, status: "approved" } : d)),
    }));
    get().persist();
  },

  addRecords: (records) => {
    set((s) => ({ records: [...s.records, ...records] }));
    get().persist();
  },
  correctRecord: (recordId, newValue, reason) => {
    set((s) => ({
      records: s.records.map((r) =>
        r.id === recordId ? { ...r, value: newValue, evidence: "measured", notes: `Corrected: ${reason}` } : r
      ),
    }));
    get().addAudit({ recordId, kind: "correct", message: reason, after: String(newValue) });
  },
  rejectRecord: (recordId) => {
    set((s) => ({ records: s.records.map((r) => (r.id === recordId ? { ...r, status: "rejected" } : r)) }));
    get().persist();
  },

  setReconResolution: (res) => {
    set((s) => ({
      reconResolutions: [...s.reconResolutions.filter((r) => r.checkId !== res.checkId), res],
    }));
    if (res.recordOverrides?.length) {
      const ovs = res.recordOverrides;
      set((s) => ({
        records: s.records.map((r) => {
          const ov = ovs.find((x) => x.recordId === r.id);
          return ov ? { ...r, value: ov.newValue, evidence: "measured", notes: "Reconciliation correction" } : r;
        }),
      }));
    }
    if (res.supersedeRecordIds) {
      const newIds = new Set(res.supersedeRecordIds);
      set((s) => ({
        records: s.records.map((r) => {
          // restore records superseded by a PREVIOUS resolution of THIS check
          if (r.status === "superseded" && r.supersededByCheckId === res.checkId && !newIds.has(r.id))
            return { ...r, status: "approved" as const, notes: "Restored after reconciliation re-resolution", supersededByCheckId: undefined };
          // supersede the newly-chosen losing source
          if (r.status === "approved" && newIds.has(r.id))
            return { ...r, status: "superseded" as const, notes: "Superseded by reconciliation resolution", supersededByCheckId: res.checkId };
          return r;
        }),
      }));
    }
    get().addAudit({ kind: "reconcile", message: `Reconciliation resolved: ${res.checkId}`, after: res.choice });
    get().persist();
  },

  clearReconResolution: (checkId) => {
    const cur = get().reconResolutions.find((r) => r.checkId === checkId);
    set((s) => ({ reconResolutions: s.reconResolutions.filter((r) => r.checkId !== checkId) }));
    if (cur?.supersedeRecordIds?.length) {
      set((s) => ({
        records: s.records.map((r) =>
          r.status === "superseded" && r.supersededByCheckId === checkId
            ? { ...r, status: "approved" as const, notes: "Restored after reconciliation reset", supersededByCheckId: undefined }
            : r
        ),
      }));
    }
    get().addAudit({ kind: "reconcile", message: `Reconciliation resolution cleared: ${checkId}` });
    get().persist();
  },

  upsertOpportunity: (o) => {
    set((s) => ({ opportunities: [...s.opportunities.filter((x) => x.id !== o.id), o] }));
    get().persist();
  },
  convertOpportunity: (oppId, project) => {
    set((s) => ({
      projects: [...s.projects, project],
      opportunities: s.opportunities.map((o) => (o.id === oppId ? { ...o, projectId: project.id } : o)),
    }));
    get().persist();
  },
  addProject: (p) => {
    set((s) => ({ projects: [...s.projects, p] }));
    get().addAudit({ kind: "reconcile", message: `Project created: ${p.title}` });
    get().persist();
  },
  updateProject: (id, patch) => {
    set((s) => ({ projects: s.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));
    get().persist();
  },
  removeProject: (id) => {
    const gone = get().projects.find((p) => p.id === id);
    set((s) => ({ projects: s.projects.filter((p) => p.id !== id) }));
    if (gone) get().addAudit({ kind: "reconcile", message: `Project removed: ${gone.title}` });
    get().persist();
  },

  addChat: (m) => {
    set((s) => ({ chat: [...s.chat, m] }));
    get().persist();
  },
  clearChat: () => {
    set({ chat: [] });
    get().persist();
  },
  setDemoMode: (v) => {
    set({ demoMode: v });
    get().persist();
  },
  setLandingSeen: (v) => {
    set({ landingSeen: v });
    get().persist();
  },

  /* ============================ people & responsibility ============================ */
  addTeamMember: (m) => {
    const id = m.id ?? uid();
    if (get().team.some((x) => x.id === id)) return id;
    set((s) => ({ team: [...s.team, { ...m, id } as TeamMember] }));
    get().addAudit({ kind: "assign", message: `Team member added: ${m.name} (${m.role})` });
    get().persist();
    return id;
  },
  removeTeamMember: (id) => {
    const gone = get().team.find((m) => m.id === id);
    set((s) => ({
      team: s.team.filter((m) => m.id !== id),
      responsibilities: s.responsibilities.map((r) =>
        r.ownerMemberId === id ? { ...r, ownerMemberId: undefined } : r
      ),
      tasks: s.tasks.map((t) => (t.ownerMemberId === id ? { ...t, ownerMemberId: undefined } : t)),
    }));
    if (gone) get().addAudit({ kind: "assign", message: `Team member removed: ${gone.name}` });
    get().persist();
  },
  upsertResponsibility: (row) => {
    const exists = get().responsibilities.some((r) => r.id === row.id);
    set((s) => ({
      responsibilities: exists
        ? s.responsibilities.map((r) => (r.id === row.id ? row : r))
        : [...s.responsibilities, row],
    }));
    const owner = get().team.find((m) => m.id === row.ownerMemberId);
    if (owner) {
      get().addAudit({ kind: "assign", message: `${row.task} → ${owner.name}${row.reviewerMemberId ? " (reviewer set)" : ""}` });
    }
    get().persist();
  },
  removeResponsibility: (id) => {
    set((s) => ({ responsibilities: s.responsibilities.filter((r) => r.id !== id) }));
    get().persist();
  },
  addTask: (t) => {
    /* idempotent on sourceRef — queue generators re-run without spamming */
    if (t.sourceRef) {
      const existing = get().tasks.find((x) => x.sourceRef === t.sourceRef && !x.done);
      if (existing) return existing.id;
    }
    const id = t.id ?? uid();
    const item: TaskItem = { ...t, id, createdAt: t.createdAt ?? Date.now() };
    set((s) => ({ tasks: [item, ...s.tasks] }));
    get().addAudit({ kind: "task", message: `Task raised: ${t.title}`, after: t.kind });
    get().persist();
    return id;
  },
  updateTask: (id, patch) => {
    set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
    if (patch.ownerMemberId !== undefined) {
      const t = get().tasks.find((x) => x.id === id);
      const owner = get().team.find((m) => m.id === t?.ownerMemberId);
      if (owner && t) {
        get().addAudit({ kind: "assign", message: `${t.title} → ${owner.name}` });
      }
    }
    get().persist();
  },
  completeTask: (id) => {
    const t = get().tasks.find((x) => x.id === id);
    if (!t || t.done) return;
    set((s) => ({ tasks: s.tasks.map((x) => (x.id === id ? { ...x, done: true } : x)) }));
    get().addAudit({ kind: "task-done", message: `Task completed: ${t.title}` });
    get().persist();
  },

  /* ============================ instruments / screening / runs ============================ */
  addInstrument: (i) => {
    if (get().instruments.some((x) => x.id === i.id)) return;
    set((s) => ({ instruments: [...s.instruments, i] }));
    get().addAudit({
      kind: "instrument",
      message: `Instrument added: ${i.kind} covering ${i.kWhCovered.toLocaleString()} kWh (${i.year})— verification outstanding`,
    });
    get().persist();
  },
  updateInstrument: (id, patch) => {
    const before = get().instruments.find((i) => i.id === id);
    set((s) => ({ instruments: s.instruments.map((i) => (i.id === id ? { ...i, ...patch } : i)) }));
    if (before && patch.verified !== undefined && before.verified !== patch.verified) {
      get().addAudit({
        kind: "instrument",
        message: patch.verified
          ? `Retirement/ownership evidence CHECKED for ${before.kind} ${before.year} — may now support the market-based claim`
          : `Verification withdrawn for ${before.kind} ${before.year} — excluded from market-based claims`,
        after: patch.verified ? "verified" : "unverified",
      });
    }
    get().persist();
  },
  removeInstrument: (id) => {
    set((s) => ({ instruments: s.instruments.filter((i) => i.id !== id) }));
    get().persist();
  },
  setScreening: (sNew) => {
    set((s) => ({ screening: [...s.screening.filter((x) => x.id !== sNew.id), sNew] }));
    get().addAudit({
      kind: "screen",
      message: `Scope 3 Cat ${sNew.cat} screening: ${sNew.applicable ? `applicable (${sNew.relevance})` : "not applicable"}`,
      after: sNew.status,
    });
    get().persist();
  },
  recordRun: (run) => {
    const dupe = get().calcRuns.find((r) => r.id === run.id);
    if (dupe) return;
    const same = get().calcRuns.find(
      (r) => r.companyId === run.companyId && r.inputDigest === run.inputDigest
    );
    if (same) return; // identical inputs → identical run, don't inflate history
    set((s) => ({ calcRuns: [run, ...s.calcRuns].slice(0, 60) }));
    get().addAudit({
      kind: "calc-run",
      message: `Inventory run recorded (${run.trigger}) — total ${run.total.toFixed(1)} tCO2e over ${run.recordCount} records`,
      after: run.inputDigest,
    });
    get().persist();
  },

  /* ============================ institutional portfolios ============================ */
  addPortfolio: (p) => {
    const id = p.id ?? uid();
    if (get().portfolios.some((x) => x.id === id)) return id;
    set((s) => ({ portfolios: [...s.portfolios, { ...p, id }] }));
    get().addAudit({ kind: "portfolio", message: `Portfolio created: ${p.name}` });
    get().persist();
    return id;
  },
  removePortfolio: (id) => {
    set((s) => ({
      portfolios: s.portfolios.filter((p) => p.id !== id),
      investees: s.investees.filter((i) => i.portfolioId !== id),
    }));
    get().addAudit({ kind: "portfolio", message: `Portfolio removed (and its investees) — ${id}` });
    get().persist();
  },
  upsertInvestee: (i) => {
    const exists = get().investees.some((x) => x.id === i.id);
    set((s) => ({ investees: exists ? s.investees.map((x) => (x.id === i.id ? i : x)) : [...s.investees, i] }));
    get().addAudit({ kind: "portfolio", message: exists ? `Investment updated: ${i.name}` : `Investment added: ${i.name} (${i.type})` });
    get().persist();
  },
  removeInvestee: (id) => {
    set((s) => ({ investees: s.investees.filter((i) => i.id !== id) }));
    get().persist();
  },

  /* ============================ factor overrides ============================ */
  addFactorOverride: (o) => {
    set((s) => ({ factorOverrides: [...s.factorOverrides.filter((x) => x.metric !== o.metric), o] }));
    get().addAudit({
      kind: "edit",
      message: `Factor override set for ${o.metric} — ${o.valueKgPerUnit} kgCO2e per unit (company-confirmed; library untouched)`,
      after: o.basis,
    });
    get().persist();
  },
  removeFactorOverride: (metric) => {
    set((s) => ({ factorOverrides: s.factorOverrides.filter((o) => o.metric !== metric) }));
    get().addAudit({ kind: "edit", message: `Factor override withdrawn for ${metric} — back to library factor` });
    get().persist();
  },

  /* ============================ persona ============================ */
  setActivePersona: (r) => {
    set({ activePersona: r });
    get().persist();
  },

  resetAll: async () => {
    await wipeAll();
    set({
      companies: [],
      currentCompanyId: null,
      docs: [],
      records: [],
      audit: [],
      reconResolutions: [],
      opportunities: [],
      projects: [],
      chat: [],
      demoMode: false,
      landingSeen: false,
      team: [],
      responsibilities: [],
      tasks: [],
      instruments: [],
      screening: [],
      calcRuns: [],
      portfolios: [],
      investees: [],
      factorOverrides: [],
      activePersona: null,
    });
    get().persist();
  },
}));

async function wipeCompanyFiles(companyId: string) {
  try {
    const rows = await db.files.where("companyId").equals(companyId).toArray();
    for (const r of rows) await db.files.delete(r.id);
  } catch {
    /* noop */
  }
}

/* ---------------- Selectors / helpers ---------------- */
export function useCurrentCompany(): Company | null {
  return useStore((s) => s.companies.find((c) => c.id === s.currentCompanyId) ?? null);
}

/* Snapshot-safe derived selectors: the raw slice is picked stable from the
 * store, and the derived array is cached with useMemo — never a fresh array
 * per snapshot check (that would loop useSyncExternalStore forever). */
export function useCompanyDocs(): CompanyDoc[] {
  const docs = useStore((s) => s.docs);
  const companyId = useStore((s) => s.currentCompanyId);
  return useMemo(() => docs.filter((d) => d.companyId === companyId), [docs, companyId]);
}

export function useCompanyRecords(): OperationalRecord[] {
  const records = useStore((s) => s.records);
  const companyId = useStore((s) => s.currentCompanyId);
  return useMemo(() => records.filter((r) => r.companyId === companyId), [records, companyId]);
}

export function useCurrency(): string {
  return useStore((s) => s.companies.find((c) => c.id === s.currentCompanyId)?.currency ?? "USD");
}

export function useCurrencySymbol(): string {
  return useStore((s) => s.companies.find((c) => c.id === s.currentCompanyId)?.currencySymbol ?? "US$");
}

/* ---------------- intelligence expansion selectors ---------------- */
export function useCompanyTeam(): TeamMember[] {
  const team = useStore((s) => s.team);
  const companyId = useStore((s) => s.currentCompanyId);
  return useMemo(() => team.filter((m) => m.companyId === companyId), [team, companyId]);
}

export function useCompanyResponsibilities(): ResponsibilityRow[] {
  const rows = useStore((s) => s.responsibilities);
  const companyId = useStore((s) => s.currentCompanyId);
  return useMemo(() => rows.filter((r) => r.companyId === companyId), [rows, companyId]);
}

export function useCompanyTasks(): TaskItem[] {
  const tasks = useStore((s) => s.tasks);
  const companyId = useStore((s) => s.currentCompanyId);
  return useMemo(() => tasks.filter((t) => t.companyId === companyId), [tasks, companyId]);
}

export function useCompanyInstruments(): EnergyInstrument[] {
  const instruments = useStore((s) => s.instruments);
  const companyId = useStore((s) => s.currentCompanyId);
  return useMemo(() => instruments.filter((i) => i.companyId === companyId), [instruments, companyId]);
}

export function useCompanyScreening(): Scope3Screening[] {
  const screening = useStore((s) => s.screening);
  const companyId = useStore((s) => s.currentCompanyId);
  return useMemo(() => screening.filter((s) => s.companyId === companyId), [screening, companyId]);
}

export function useCompanyCalcRuns(): CalculationRun[] {
  const runs = useStore((s) => s.calcRuns);
  const companyId = useStore((s) => s.currentCompanyId);
  return useMemo(() => runs.filter((r) => r.companyId === companyId), [runs, companyId]);
}

export function useCompanyPortfolios(): Portfolio[] {
  const portfolios = useStore((s) => s.portfolios);
  const companyId = useStore((s) => s.currentCompanyId);
  return useMemo(() => portfolios.filter((p) => p.companyId === companyId), [portfolios, companyId]);
}

export function useCompanyInvestees(): Investee[] {
  const investees = useStore((s) => s.investees);
  const portfolios = useCompanyPortfolios();
  return useMemo(() => {
    const ids = new Set(portfolios.map((p) => p.id));
    return investees.filter((i) => ids.has(i.portfolioId));
  }, [investees, portfolios]);
}
