"use client";

/*
 * GHG Inventory — the single calculation, presented honestly.
 * Scope 1 by group (fossil) + biogenic memo · dual Scope 2 with instrument
 * verification · all 15 Scope 3 categories with status/methodology/DQ ·
 * preserved calculation runs · engine notes surfaced, never hidden.
 */
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  BadgePercent,
  CheckCircle2,
  ChevronDown,
  CircleSlash,
  Flame,
  Factory,
  History,
  Plus,
  ShieldAlert,
  Sparkles,
  Zap,
} from "lucide-react";
import { PageTitle, Badge, Button, GlassCard, SectionHeader, Stat, EmptyState, cn } from "@/components/ui/primitives";
import { Field, Input, Select, Textarea } from "@/components/ui/forms";
import { TrendArea, MiniLegend, CHART } from "@/components/ui/charts";
import { useIntel } from "@/lib/calc/useIntel";
import { useStore } from "@/lib/store";
import { snapshotRun } from "@/lib/calc/ghg";
import { SC3_CATS, SC1_GROUP_LABEL, SC3_STATUS_LABEL, SC3_STATUS_TONE } from "@/lib/ghg";
import { fmtNum } from "@/lib/format";
import type { Scope3Category, Scope3DataStatus, Scope3Screening } from "@/lib/domain";

export default function GhgPage() {
  const router = useRouter();
  const company = useStore((s) => s.companies.find((c) => c.id === s.currentCompanyId) ?? null);
  const hydrated = useStore((s) => s.hydrated);
  const { intel, company: currentCompany } = useIntel();
  const allInstruments = useStore((s) => s.instruments);
  const screeningAll = useStore((s) => s.screening);
  const calcRuns = useStore((s) => s.calcRuns);
  const updateInstrument = useStore((s) => s.updateInstrument);
  const addInstrument = useStore((s) => s.addInstrument);
  const setScreeningItem = useStore((s) => s.setScreening);
  const recordRunAction = useStore((s) => s.recordRun);
  const addAudit = useStore((s) => s.addAudit);

  const [openCat, setOpenCat] = useState<Scope3Category | null>(null);
  const [instFormOpen, setInstFormOpen] = useState(false);
  const [snapDone, setSnapDone] = useState(false);

  useEffect(() => {
    if (hydrated && !company) router.replace("/onboarding?mode=workspace");
  }, [hydrated, company, router]);

  /* Auto-record the first snapshot when the inventory exists (calc-run audit story). */
  useEffect(() => {
    if (!company || !intel || snapDone) return;
    const mine = calcRuns.filter((r) => r.companyId === company.id);
    if (mine.length === 0) {
      const run = snapshotRun(
        {
          company: currentCompany!,
          records: useStore.getState().records.filter((r) => r.companyId === company.id && r.status === "approved"),
          instruments: allInstruments.filter((i) => i.companyId === company.id),
          screening: screeningAll.filter((s) => s.companyId === company.id),
          financedT: intel.ghg.byCatRows.find((r) => r.cat === 15)?.tCO2e ?? 0,
        },
        "first inventory render",
        `run-${Date.now().toString(36)}`,
        Date.now()
      );
      recordRunAction(run);
      setSnapDone(true);
    } else {
      setSnapDone(true);
    }
  }, [company, intel, calcRuns, currentCompany, allInstruments, screeningAll, recordRunAction, snapDone]);

  const myInstruments = useMemo(() => allInstruments.filter((i) => i.companyId === company?.id), [allInstruments, company]);
  const myScreening = useMemo(() => screeningAll.filter((s) => s.companyId === company?.id), [screeningAll, company]);
  const myRuns = useMemo(() => calcRuns.filter((r) => r.companyId === company?.id), [calcRuns, company]);

  if (!hydrated || !company || !intel) return null;
  const ghg = intel.ghg;

  if (!ghg.byCatRows.length && intel.coverage.recordCount === 0) {
    return (
      <div>
        <PageTitle title="GHG Inventory" subtitle="One calculation from approved records — nothing yet to calculate." />
        <EmptyState
          icon={<Factory size={22} />}
          title="No approved records"
          body="The inventory builds from approved, reconciled activity records. Upload evidence and approve it in Data & Evidence first."
          action={<Button onClick={() => router.push("/app/data")}>Open Data & Evidence</Button>}
        />
      </div>
    );
  }

  const scope1Groups = Object.entries(ghg.scope1ByGroup).filter(([, g]) => g.t > 0);

  const recordSnapshot = () => {
    addAudit({ kind: "calc-run", message: "Manual snapshot requested from GHG workspace" });
    const run = snapshotRun(
      {
        company: currentCompany!,
        records: useStore.getState().records.filter((r) => r.companyId === company.id && r.status === "approved"),
        instruments: myInstruments,
        screening: myScreening,
        financedT: ghg.byCatRows.find((r) => r.cat === 15)?.tCO2e ?? 0,
      },
      "manual snapshot",
      `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      Date.now()
    );
    recordRunAction(run);
  };

  return (
    <div className="space-y-6">
      <PageTitle
        title="GHG Inventory"
        subtitle="One calculation, one source of truth: approved records → classification → factors → scopes, categories, quality and preserved runs."
        actions={
          <>
            <Badge tone={ghg.gridFactorUsed?.factorClass === "illustrative" ? "amber" : "lime"} title="Grid factor class">
              {ghg.gridFactorUsed?.factorClass === "illustrative" ? "Illustrative grid factor" : "Verified grid factor basis"}
            </Badge>
            <Button variant="glass" size="sm" onClick={recordSnapshot}>
              <History size={14} /> Record snapshot
            </Button>
          </>
        }
      />

      {/* ---------------- Scope overview ---------------- */}
      <div className="grid md:grid-cols-4 gap-4">
        <Stat
          icon={<Flame size={15} />}
          label="Scope 1 (fossil)"
          value={fmtNum(ghg.scope1, 1)}
          unit="tCO2e"
          tone="coral"
          foot="Stationary, mobile, process, fugitive"
        />
        <Stat
          icon={<Zap size={15} />}
          label="Scope 2 (location-based)"
          value={fmtNum(ghg.scope2, 1)}
          unit="tCO2e"
          tone="turq"
          foot={`${fmtNum(ghg.marketBased, 1)} tCO2e market-based`}
        />
        <Stat
          icon={<ArrowDownToLine size={15} />}
          label="Scope 3 (value chain)"
          value={fmtNum(ghg.scope3, 1)}
          unit="tCO2e"
          tone="lime"
          foot={`${ghg.byCatRows.filter((r) => r.tCO2e > 0).length} of 15 categories quantified`}
        />
        <Stat
          icon={<BadgePercent size={15} />}
          label="Biogenic memo (outside totals)"
          value={fmtNum(ghg.biogenic, 1)}
          unit="tCO2e"
          tone="teal"
          foot="Reported separately by convention"
        />
      </div>

      {/* ---------------- Scope 1 + Scope 2 detail ---------------- */}
      <div className="grid lg:grid-cols-2 gap-4">
        <GlassCard>
          <SectionHeader
            title="Scope 1 — by emission group"
            subtitle="Fossil combustion and process emissions. Biomass sits in the biogenic memo, never in these totals."
            icon={<Flame size={16} />}
          />
          {scope1Groups.length === 0 ? (
            <p className="text-[12.5px] text-brand-slate/70">No Scope 1 activity recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {scope1Groups.map(([g, agg]) => (
                <div key={g} className="flex items-center justify-between gap-3 rounded-xl bg-white/50 border border-white/60 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-brand-ink">{SC1_GROUP_LABEL[g] ?? g}</div>
                    <div className="text-[11px] text-brand-slate/60">{agg.records.length} record(s) share this group</div>
                  </div>
                  <div className="num-tabular font-heading font-bold text-[15px] text-brand-ink">{fmtNum(agg.t, 2)} <span className="text-[11px] text-brand-slate/60 font-semibold">tCO2e</span></div>
                </div>
              ))}
            </div>
          )}
          {ghg.biogenic > 0 && (
            <div className="mt-3 rounded-xl bg-[#064E50]/8 border border-[#064E50]/15 px-3.5 py-2.5">
              <div className="text-[12px] font-semibold text-brand-ink">Biogenic memo: {fmtNum(ghg.biogenic, 1)} tCO2e</div>
              <p className="text-[11px] text-brand-slate/65 mt-0.5 leading-snug">
                Biomass combustion is tracked honestly in a separate ledger — it is not added into the fossil totals or the Scope 1 figure above.
              </p>
            </div>
          )}
        </GlassCard>

        <GlassCard>
          <SectionHeader
            title="Scope 2 — dual reporting"
            subtitle="Location-based uses the grid average; market-based counts only instruments with checked retirement evidence."
            icon={<Zap size={16} />}
          />
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-white/50 border border-white/60 px-3.5 py-3">
              <div className="text-[11px] font-bold uppercase tracking-[0.07em] text-brand-slate/70">Location-based</div>
              <div className="num-tabular font-heading font-bold text-[20px] text-brand-ink mt-1">{fmtNum(ghg.scope2, 1)} <span className="text-[11px] text-brand-slate/60 font-semibold">tCO2e</span></div>
              <div className="text-[10.5px] text-brand-slate/60 mt-1">grid factor {intel.ghg.gridFactorUsed?.kgCO2ePerUnit ?? "—"} kgCO2e/kWh · {intel.ghg.gridFactorUsed?.factorClass}</div>
            </div>
            <div className="rounded-xl bg-[#064E50]/8 border border-[#064E50]/15 px-3.5 py-3">
              <div className="text-[11px] font-bold uppercase tracking-[0.07em] text-brand-slate/70">Market-based</div>
              <div className="num-tabular font-heading font-bold text-[20px] text-brand-ink mt-1">{fmtNum(ghg.marketBased, 1)} <span className="text-[11px] text-brand-slate/60 font-semibold">tCO2e</span></div>
              <div className="text-[10.5px] text-brand-slate/60 mt-1">{intel.ghg.marketBasis.slice(0, 96)}…</div>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <div className="text-[12px] font-semibold text-brand-ink">Energy instruments</div>
            <Button size="sm" variant="glass" onClick={() => setInstFormOpen((v) => !v)}>
              <Plus size={13} /> Add instrument
            </Button>
          </div>
          {instFormOpen && <InstrumentForm onClose={() => setInstFormOpen(false)} />}
          <div className="mt-2 space-y-2">
            {myInstruments.length === 0 && (
              <p className="text-[11.5px] text-brand-slate/65">No instruments recorded — market-based equals location-based (residual mix).</p>
            )}
            {myInstruments.map((i) => (
              <div key={i.id} className={cn("rounded-xl border px-3.5 py-2.5", i.verified ? "bg-[#A8E600]/10 border-[#A8E600]/40" : "bg-amber-50/60 border-amber-300/50")}>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-semibold text-brand-ink truncate">
                      {i.kind} · {i.kWhCovered.toLocaleString()} kWh ({i.year})
                    </div>
                    <div className="text-[10.5px] text-brand-slate/60 truncate">{i.supplier} · {i.marketFactorKgPerKwh} kg/kWh · {i.verified ? "evidence checked" : "retirement/ownership evidence NOT checked"}</div>
                  </div>
                  <Button
                    size="sm"
                    variant={i.verified ? "ghost" : "primary"}
                    onClick={() => updateInstrument(i.id, { verified: !i.verified })}
                  >
                    {i.verified ? <> Withdraw</> : <><CheckCircle2 size={13} /> Verify evidence</>}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>

      {/* ---------------- Scope 3 — the 15 categories ---------------- */}
      <GlassCard padded={false} className="overflow-hidden">
        <div className="p-5 pb-3">
          <SectionHeader
            title="Scope 3 — the 15 value-chain categories"
            subtitle="Status is honest: quantified from evidence, estimated (labelled), awaiting data, not applicable, or excluded with a justification."
            icon={<ArrowUpFromLine size={16} />}
            actions={
              <MiniLegend
                items={[
                  { name: "Upstream (1–8)", color: CHART.turq },
                  { name: "Downstream (9–15)", color: CHART.coral },
                ]}
              />
            }
            className="mb-0"
          />
        </div>

        <div className="border-t border-white/50">
          {SC3_CATS.map((def) => {
            const row = ghg.byCatRows.find((r) => r.cat === def.cat);
            const scr = myScreening.find((s) => s.cat === def.cat);
            const status: Scope3DataStatus = row?.status ?? scr?.status ?? "not-assessed";
            const open = openCat === def.cat;
            return (
              <div key={def.cat} className="border-b border-white/40 last:border-b-0">
                <button
                  onClick={() => setOpenCat(open ? null : def.cat)}
                  className="w-full text-left px-5 py-3 grid grid-cols-[26px_1fr_150px_120px_110px_18px] items-center gap-3 hover:bg-white/40 transition-colors"
                >
                  <span className="text-[11px] font-bold text-brand-slate/60">{String(def.cat).padStart(2, "0")}</span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold text-brand-ink truncate">{def.name}</span>
                    <span className="block text-[10.5px] text-brand-slate/55 truncate">
                      {def.stream === "upstream" ? "↑ upstream" : "↓ downstream"} · {row?.methodology ?? scr?.methodology ?? "—"}
                    </span>
                  </span>
                  <span><Badge tone={SC3_STATUS_TONE[status] ?? "outline"}>{SC3_STATUS_LABEL[status]}</Badge></span>
                  <span className="num-tabular text-right font-heading font-bold text-[14px] text-brand-ink">{row ? fmtNum(row.tCO2e, 2) : "—"} <span className="text-[10px] text-brand-slate/55">t</span></span>
                  <span className="text-right text-[10.5px] text-brand-slate/55">
                    {row?.dq ? <span className={row.dq.label === "Good" ? "text-[#3a5d02] font-bold" : row.dq.label === "Moderate" ? "text-[#7a5205] font-bold" : "text-[#8f3427] font-bold"}>DQ {row.dq.avg.toFixed(1)}</span> : "—"}
                  </span>
                  <ChevronDown size={14} className={cn("text-brand-slate/50 transition-transform", open && "rotate-180")} />
                </button>
                {open && (
                  <div className="px-5 pb-4 pt-1 grid md:grid-cols-2 gap-4 bg-white/25">
                    <div className="space-y-2">
                      <p className="text-[12px] text-brand-slate/75 leading-relaxed"><span className="font-semibold text-brand-ink">What counts:</span> {def.whatCounts}</p>
                      {def.guard && (
                        <div className="flex gap-2 items-start rounded-xl bg-[#064E50]/8 border border-[#064E50]/15 px-3 py-2">
                          <CircleSlash size={13} className="mt-0.5 text-[#064E50] shrink-0" />
                          <p className="text-[11px] text-brand-slate/75 leading-snug">{def.guard}</p>
                        </div>
                      )}
                      <p className="text-[11px] text-brand-slate/65 leading-snug"><span className="font-semibold">Platform collects:</span> {def.collects.join(" · ")}</p>
                      {(row?.notes.length ?? 0) > 0 && (
                        <ul className="space-y-1">
                          {row!.notes.map((nt, i) => (
                            <li key={i} className="flex gap-1.5 text-[11px] text-brand-slate/70"><span>•</span> {nt}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                    {/* screening editor */}
                    {scr && (
                      <div className="rounded-xl border border-white/70 bg-white/60 p-3.5">
                        <div className="text-[11.5px] font-bold uppercase tracking-[0.07em] text-brand-slate/70 mb-2">Screening record</div>
                        <div className="grid grid-cols-2 gap-2.5">
                          <Field label="Applicable?">
                            <Select
                              value={scr.applicable ? "yes" : "no"}
                              onChange={(e) => setScreeningItem({ ...scr, applicable: e.target.value === "yes", status: e.target.value === "yes" ? (scr.status === "not-applicable" ? "awaiting-data" : scr.status) : "not-applicable", reviewedAt: Date.now() })}
                            >
                              <option value="yes">Yes — relevant</option>
                              <option value="no">No — not applicable</option>
                            </Select>
                          </Field>
                          <Field label="Relevance">
                            <Select value={scr.relevance} onChange={(e) => setScreeningItem({ ...scr, relevance: e.target.value as Scope3Screening["relevance"], reviewedAt: Date.now() })}>
                              <option value="material">Material</option>
                              <option value="moderate">Moderate</option>
                              <option value="low">Low</option>
                              <option value="none">None</option>
                            </Select>
                          </Field>
                        </div>
                        <Field label="Status" className="mt-2">
                          <Select value={scr.status} onChange={(e) => setScreeningItem({ ...scr, status: e.target.value as Scope3DataStatus, reviewedAt: Date.now() })}>
                            {(["quantified", "estimated", "awaiting-data", "not-applicable", "excluded", "not-assessed"] as Scope3DataStatus[]).map((s) => (
                              <option key={s} value={s}>{SC3_STATUS_LABEL[s]}</option>
                            ))}
                          </Select>
                        </Field>
                        <Field label="Justification / exclusion note" className="mt-2">
                          <Textarea
                            rows={2}
                            value={scr.justification ?? scr.exclusionsNote ?? ""}
                            placeholder="Required when marking a category not-applicable or excluded…"
                            onChange={(e) => setScreeningItem({ ...scr, justification: e.target.value, exclusionsNote: e.target.value, reviewedAt: Date.now() })}
                          />
                        </Field>
                        <div className="text-[10px] text-brand-slate/55 mt-1.5">
                          {scr.reviewedBy ? `Last reviewed by ${scr.reviewedBy}` : "Not yet reviewed"} · every screening change is audited
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </GlassCard>

      {/* ---------------- Engine notes + runs ---------------- */}
      <div className="grid lg:grid-cols-2 gap-4">
        <GlassCard>
          <SectionHeader title="Engine notes" subtitle="Honest guard rails from the calculation — visible, not buried." icon={<ShieldAlert size={16} />} />
          {ghg.notes.length === 0 ? (
            <p className="text-[12.5px] text-brand-slate/70">No special notes this period.</p>
          ) : (
            <ul className="space-y-2">
              {ghg.notes.map((n, i) => (
                <li key={i} className="flex gap-2 rounded-xl bg-amber-50/70 border border-amber-200/60 px-3 py-2 text-[11.5px] text-[#6a4a08] leading-snug">
                  <CircleSlash size={13} className="mt-0.5 shrink-0" /> {n}
                </li>
              ))}
            </ul>
          )}
        </GlassCard>

        <GlassCard>
          <SectionHeader
            title="Calculation runs"
            subtitle="Every run preserves its inputs (digest), factor versions and results — nothing is recalculated silently."
            icon={<History size={16} />}
            actions={<Badge tone="turq">{myRuns.length}</Badge>}
          />
          {myRuns.length === 0 ? (
            <p className="text-[12.5px] text-brand-slate/70">No runs recorded yet.</p>
          ) : (
            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {myRuns.map((r) => (
                <div key={r.id} className="rounded-xl bg-white/55 border border-white/60 px-3.5 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-brand-ink">{r.trigger}</span>
                    <span className="text-[10.5px] text-brand-slate/55">{new Date(r.at).toLocaleString()} · digest {r.inputDigest}</span>
                  </div>
                  <div className="mt-1 text-[11px] text-brand-slate/70">
                    S1 {fmtNum(r.scope1Fossil, 1)} · S2 {fmtNum(r.scope2Location, 1)} (mkt {fmtNum(r.scope2Market, 1)}) · S3 {fmtNum(Object.values(r.scope3ByCat).reduce((s, x) => s + x, 0), 1)} → <b>{fmtNum(r.total, 1)} tCO2e</b> · {r.recordCount} records · {r.factorKeysUsed.length} factors
                  </div>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      </div>

      {/* monthly trend from the engine */}
      {Object.keys(ghg.byMonth).length > 1 && (
        <GlassCard>
          <SectionHeader title="Monthly inventory trend" subtitle="Counted emissions only — the biogenic memo is kept outside." icon={<Sparkles size={16} />} />
          <TrendArea
            data={Object.entries(ghg.byMonth).map(([month, v]) => ({ month, v }))}
            series={[{ key: "v", name: "Inventory total", color: CHART.turq, unit: "tCO2e" }]}
          />
        </GlassCard>
      )}
    </div>
  );
}

/* ---------- small add-instrument form ---------- */
function InstrumentForm({ onClose }: { onClose: () => void }) {
  const companyId = useStore((s) => s.currentCompanyId)!;
  const addInstrument = useStore((s) => s.addInstrument);
  const [kind, setKind] = useState("EAC");
  const [supplier, setSupplier] = useState("");
  const [kwh, setKwh] = useState("");
  const [factor, setFactor] = useState("0");
  const [year, setYear] = useState("2026");
  const [ownership, setOwnership] = useState("");
  return (
    <div className="mt-2 rounded-xl border border-white/70 bg-white/70 p-3.5">
      <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5">
        <Field label="Instrument type">
          <Select value={kind} onChange={(e) => setKind(e.target.value)}>
            {["EAC", "REC", "I-REC", "PPA", "Green tariff", "Supplier-specific factor"].map((k) => (
              <option key={k} value={k}>{k}</option>
            ))}
          </Select>
        </Field>
        <Field label="Supplier / issuer"><Input value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="e.g. SolarTech" /></Field>
        <Field label="Year"><Input value={year} onChange={(e) => setYear(e.target.value)} /></Field>
        <Field label="kWh covered"><Input inputMode="numeric" value={kwh} onChange={(e) => setKwh(e.target.value)} placeholder="35000" /></Field>
        <Field label="Market factor kg/kWh" hint="0 = attribute-only claim"><Input inputMode="decimal" value={factor} onChange={(e) => setFactor(e.target.value)} /></Field>
        <Field label="Ownership note (required)"><Input value={ownership} onChange={(e) => setOwnership(e.target.value)} placeholder="Contract clause §…" /></Field>
      </div>
      <div className="mt-2.5 flex justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
        <Button
          size="sm"
          disabled={!kwh || Number.isNaN(Number(kwh))}
          onClick={() => {
            if (!userIdOk(kwh)) return;
            addInstrument({
              id: `inst-${Date.now().toString(36)}`,
              companyId,
              kind: kind as import("@/lib/domain").EnergyInstrument["kind"],
              supplier: supplier || undefined,
              kWhCovered: Number(kwh),
              marketFactorKgPerKwh: Number(factor) || 0,
              year,
              ownershipNote: ownership || "Not yet documented",
              evidenceDocIds: [],
              verified: false,
              createdAt: Date.now(),
            });
            onClose();
          }}
        >
          Add (unverified — until evidence checked)
        </Button>
      </div>
    </div>
  );
}

function userIdOk(v: string): boolean {
  return isFinite(Number(v)) && Number(v) > 0;
}
