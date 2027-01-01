"use client";

/*
 * Administration — company settings, factor transparency table, storage
 * summary and a guard-railed danger zone (workspace reset, demo exit).
 */
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Calendar,
  Coins,
  Database,
  FlaskConical,
  HardDrive,
  ShieldCheck,
  Sliders,
  Trash2,
  Eye,
} from "lucide-react";
import { PageTitle, Badge, Button, GlassCard, SectionHeader, Stat, cn } from "@/components/ui/primitives";
import { Field, Input, Select } from "@/components/ui/forms";
import { useStore } from "@/lib/store";
import { FACTORS, gridFactor } from "@/lib/calc/factors";
import { INDUSTRY_IDS } from "@/lib/industries";
import { onCountryChange } from "@/lib/regulatory";
import { ensureRegTasks } from "@/lib/calc/queue";

const FACTOR_CLASSES: Record<string, { tone: "lime" | "amber"; label: string }> = {
  standard: { tone: "lime", label: "standard" },
  illustrative: { tone: "amber", label: "illustrative" },
};

export default function AdminPage() {
  const router = useRouter();
  const company = useStore((s) => s.companies.find((c) => c.id === s.currentCompanyId) ?? null);
  const hydrated = useStore((s) => s.hydrated);
  const updateCompany = useStore((s) => s.updateCompany);
  const resetAll = useStore((s) => s.resetAll);
  const setDemoMode = useStore((s) => s.setDemoMode);
  const demoMode = useStore((s) => s.demoMode);
  const docs = useStore((s) => s.docs);
  const records = useStore((s) => s.records);
  const projects = useStore((s) => s.projects);
  const audit = useStore((s) => s.audit);
  const reconResolutions = useStore((s) => s.reconResolutions);
  const toast = useStore((s) => s.toast);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (hydrated && !company) router.replace("/onboarding?mode=workspace");
  }, [hydrated, company, router]);

  if (!hydrated || !company) return null;

  const gf = gridFactor(company.market ?? "Other");
  const marketFactors = FACTORS.filter((f) => f.geography.includes(company.market) || f.geography.includes("Global")).slice(0, 10);

  return (
    <div>
      <PageTitle
        title="Administration"
        subtitle="Workspace settings, the transparent factor table, storage summary and the danger zone."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <Stat icon={<Database size={15} />} label="Documents" value={String(docs.length)} foot={`${docs.filter((d) => d.status === "approved").length} approved`} tone="turq" />
        <Stat icon={<HardDrive size={15} />} label="Data records" value={String(records.length)} foot={`${records.filter((r) => r.status === "approved").length} approved`} tone="teal" />
        <Stat icon={<Sliders size={15} />} label="Projects" value={String(projects.length)} foot={`${reconResolutions.length} reconciliation decisions`} tone="lime" />
        <Stat icon={<ShieldCheck size={15} />} label="Audit trail" value={String(audit.length)} foot="events retained" tone="turq" />
      </div>

      <div className="grid lg:grid-cols-2 gap-4 mb-6">
        <GlassCard>
          <SectionHeader title="Company profile" subtitle="Core identity. Industry & checklist were fixed at onboarding by design (checklists must stay comparable)." icon={<Building2 size={16} />} />
          <div className="space-y-3">
            <Field label="Registered name">
              <Input value={company.name} onChange={(e) => updateCompany(company.id, { name: e.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="City">
                <Input value={company.city} onChange={(e) => updateCompany(company.id, { city: e.target.value })} />
              </Field>
              <Field label="Country">
                <Input value={company.country} onChange={(e) => updateCompany(company.id, { country: e.target.value })} />
              </Field>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Currency">
                <Input value={company.currency} disabled className="opacity-70" />
              </Field>
              <Field label="Employees">
                <Input
                  type="number"
                  value={String(company.employees ?? 0)}
                  onChange={(e) => updateCompany(company.id, { employees: Number(e.target.value) || 0 })}
                />
              </Field>
              <Field label="Market" hint="Changing the market re-derives the grid factor and re-flags the regulatory register — tasks are raised automatically.">
                <Select
                  value={company.market}
                  onChange={(e) => {
                    const next = e.target.value as typeof company.market;
                    if (next === company.market) return;
                    const result = onCountryChange(company.market, { ...company, market: next });
                    updateCompany(company.id, { market: next });
                    if (result.taskSpecs.length > 0) ensureRegTasks(company.id, result.taskSpecs);
                    if (result.notes.length > 0) {
                      toast({
                        title: "Market updated — the inventory recalculates",
                        body: `${result.notes.join(" ")} Regulatory re-check tasks were queued for the compliance officer.`,
                        tone: "info",
                      });
                    }
                  }}
                >
                  {["Zimbabwe", "Kenya", "Nigeria", "South Africa", "India", "European Union", "Other"].map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </Select>
              </Field>
            </div>
            <div className="rounded-xl bg-[#064E50]/6 px-3.5 py-2.5 text-[11.5px] text-brand-slate/75 flex items-center gap-2">
              <Coins size={13} className="text-[#064E50]" />
              Industry: <b className="text-brand-ink">{INDUSTRY_IDS.includes(company.industryId) ? company.industryId : "—"}</b> (fixed at onboarding — set per checklist design)
            </div>
            <div className="rounded-xl border border-white/60 bg-white/45 px-3.5 py-3">
              <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-brand-slate/70 mb-1.5">Regulatory & listing profile</div>
              <p className="text-[10.5px] text-brand-slate/60 leading-snug mb-2">
                These toggles drive framework applicability (compliance register), the Financed Emissions workspace and reporting targets. Cross-check them against your actual situation.
              </p>
              <div className="grid grid-cols-3 gap-2">
                <Field label="Financial institution" hint="lends/invests → PCAF, Cat 15">
                  <Select
                    value={company.isFinancial ? "yes" : "no"}
                    onChange={(e) => updateCompany(company.id, { isFinancial: e.target.value === "yes" })}
                  >
                    <option value="no">No</option>
                    <option value="yes">Yes</option>
                  </Select>
                </Field>
                <Field label="Listed / disclosing" hint="capital markets → ISSB S2">
                  <Select
                    value={company.isListed ? "yes" : "no"}
                    onChange={(e) => updateCompany(company.id, { isListed: e.target.value === "yes" })}
                  >
                    <option value="no">No</option>
                    <option value="yes">Yes</option>
                  </Select>
                </Field>
                <Field label="Exports to EU (CBAM)" hint="e.g. European Union — list destination markets">
                  <Input
                    value={(company.exportsTo ?? []).join(", ")}
                    placeholder="European Union"
                    onChange={(e) =>
                      updateCompany(company.id, {
                        exportsTo: e.target.value
                          .split(",")
                          .map((x) => x.trim())
                          .filter((x) => x.length > 0),
                      })
                    }
                  />
                </Field>
              </div>
            </div>
          </div>
        </GlassCard>

        <GlassCard>
          <SectionHeader title="Reporting period" subtitle="The window every dashboard aggregates across." icon={<Calendar size={16} />} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Period start">
              <Input type="date" value={company.periodStart} onChange={(e) => updateCompany(company.id, { periodStart: e.target.value })} />
            </Field>
            <Field label="Period end">
              <Input type="date" value={company.periodEnd} onChange={(e) => updateCompany(company.id, { periodEnd: e.target.value })} />
            </Field>
          </div>
          <div className="mt-3 rounded-xl bg-[#064E50]/6 px-3.5 py-2.5 text-[11.5px] text-brand-slate/75 leading-snug">
            Charts render the months found in approved records. Changing the period re-labels intensity denominators but never deletes data — the audit trail is permanent.
          </div>

          <div className="mt-4">
            <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-brand-slate/70 mb-2">Workspace mode</div>
            {demoMode ? (
              <div className="amber-chip rounded-xl px-3.5 py-2.5 text-[12px] text-[#7a5205]/90 flex items-center justify-between gap-2">
                <span>Demo workspace active — synthetic data, clearly labelled.</span>
                <Button size="sm" variant="glass" onClick={() => { setDemoMode(false); toast({ title: "Demo flag switched off", body: "This workspace's synthetic provenance labels remain on its records — honesty by construction.", tone: "info" }); }}>
                  Switch off flag
                </Button>
              </div>
            ) : (
              <div className="rounded-xl border border-[#064E50]/12 bg-white/45 px-3.5 py-2.5 text-[12px] text-brand-slate/75 flex items-center gap-2">
                <Badge tone="lime">document-driven workspace</Badge> your own uploads, real provenance
              </div>
            )}
          </div>
        </GlassCard>
      </div>

      {/* factor transparency */}
      <GlassCard className="mb-6">
        <SectionHeader
          title="Conversion factor table"
          subtitle={`What the maths uses — geography selected for ${company.market}. Any factor the inventory flags as illustrative appears identically here.`}
          icon={<FlaskConical size={16} />}
        />
        <div className="overflow-x-auto rounded-xl border border-[#064E50]/10">
          <table className="w-full text-[11.5px] bg-white/60">
            <thead className="bg-[#064E50]/8 text-brand-deep">
              <tr>
                <th className="text-left font-semibold py-2 px-3">Factor</th>
                <th className="text-left font-semibold py-2 px-3">Value</th>
                <th className="text-left font-semibold py-2 px-3">Scope</th>
                <th className="text-left font-semibold py-2 px-3">Geography</th>
                <th className="text-left font-semibold py-2 px-3">Class</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-[#064E50]/8">
                <td className="py-2 px-3 font-semibold text-brand-ink">Grid electricity ({company.market})</td>
                <td className="py-2 px-3 num-tabular">{gf.kgCO2ePerUnit} {gf.unit}</td>
                <td className="py-2 px-3">2</td>
                <td className="py-2 px-3 text-brand-slate/70">{gf.geography}</td>
                <td className="py-2 px-3"><Badge tone={FACTOR_CLASSES[gf.factorClass].tone}>{FACTOR_CLASSES[gf.factorClass].label}</Badge></td>
              </tr>
              {marketFactors.map((f) => (
                <tr key={f.key} className="border-t border-[#064E50]/8">
                  <td className="py-2 px-3 font-semibold text-brand-ink">{f.name}</td>
                  <td className="py-2 px-3 num-tabular">{f.kgCO2ePerUnit} {f.unit}</td>
                  <td className="py-2 px-3">{f.scope}</td>
                  <td className="py-2 px-3 text-brand-slate/70">{f.geography}</td>
                  <td className="py-2 px-3"><Badge tone={FACTOR_CLASSES[f.factorClass]?.tone ?? "outline"}>{FACTOR_CLASSES[f.factorClass]?.label ?? f.factorClass}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>

      {/* danger zone */}
      <GlassCard className="border-[#F07867]/35">
        <SectionHeader title="Danger zone" subtitle="Deletion is deliberate and confirmed — the prototype never destroys work silently." icon={<Trash2 size={16} />} />
        {confirmReset ? (
          <div className="coral-chip rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex-1 text-[12px] text-[#8f3427] leading-snug">
              <b>Really erase this workspace?</b> All documents, records, reconciliation decisions, projects, chat and audit history will be deleted from this browser's database. This cannot be undone.
            </div>
            <div className="flex gap-2 shrink-0">
              <Button variant="ghost" size="sm" onClick={() => setConfirmReset(false)}>Keep my data</Button>
              <Button
                variant="danger"
                size="sm"
                onClick={async () => {
                  await resetAll();
                  toast({ title: "Workspace reset", body: "Nothing left — starting fresh.", tone: "info" });
                  router.push("/");
                }}
              >
                <Trash2 size={13} /> Erase everything
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="text-[12px] text-brand-slate/75 flex items-center gap-2">
              <Eye size={13} className="text-[#064E50]" /> Data never leaves this device (IndexedDB + local files, stored as blobs for re-download).
            </div>
            <Button variant="danger" size="sm" onClick={() => setConfirmReset(true)}>
              <Trash2 size={13} /> Reset workspace
            </Button>
          </div>
        )}
      </GlassCard>
    </div>
  );
}
