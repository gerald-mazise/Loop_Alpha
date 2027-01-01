"use client";

/*
 * My Business — operational profile that feeds context (the industry
 * checklist is fixed at onboarding by design). Facilities, products and
 * description are editable; currency/market roll into factor selection.
 */
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  Factory,
  MapPin,
  Plus,
  Trash2,
  Warehouse,
} from "lucide-react";
import { PageTitle, Badge, Button, GlassCard, SectionHeader, cn } from "@/components/ui/primitives";
import { Field, Input } from "@/components/ui/forms";
import { useStore, uid } from "@/lib/store";
import { INDUSTRIES, STAGE_LABELS } from "@/lib/industries";
import type { Company } from "@/lib/domain";
import { monthLabel } from "@/lib/format";

export default function BusinessPage() {
  const router = useRouter();
  const company = useStore((s) => s.companies.find((c) => c.id === s.currentCompanyId) ?? null);
  const hydrated = useStore((s) => s.hydrated);
  const demoMode = useStore((s) => s.demoMode);
  const updateCompany = useStore((s) => s.updateCompany);
  const allRecords = useStore((s) => s.records);
  const toast = useStore((s) => s.toast);

  const [productsDraft, setProductsDraft] = useState("");

  useEffect(() => {
    if (hydrated && !company) router.replace("/onboarding?mode=workspace");
  }, [hydrated, company, router]);

  useEffect(() => {
    setProductsDraft(company?.products.join(", ") ?? "");
  }, [company?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!hydrated || !company) return null;
  const approvedRecords = allRecords.filter((r) => r.companyId === company.id && r.status === "approved");
  const draft = productsDraft
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  const productsDirty = draft.join("|") !== company.products.join("|");

  return (
    <div>
      <PageTitle
        title="My Business"
        subtitle="The operational context your results are framed by. Every field feeds the audit trail on change."
        actions={
          <div className="flex items-center gap-2">
            {demoMode && <Badge tone="amber">Demo data — synthetic profile</Badge>}
            <Badge tone="outline"><Factory size={11} /> {INDUSTRIES[company.industryId].name}</Badge>
          </div>
        }
      />

      <div className="grid lg:grid-cols-2 gap-4 mb-6">
        <GlassCard>
          <SectionHeader title="Identity" subtitle="Shown on reports and the Data Passport." icon={<Building2 size={16} />} />
          <div className="space-y-3">
            <Field label="Registered name">
              <Input value={company.name} onChange={(e) => updateCompany(company.id, { name: e.target.value })} />
            </Field>
            <Field label="What the business does" hint="one or two sentences; context for reports">
              <Input value={company.description} onChange={(e) => updateCompany(company.id, { description: e.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Operating scale note">
                <Input value={company.operatingScale} onChange={(e) => updateCompany(company.id, { operatingScale: e.target.value })} />
              </Field>
              <Field label="Employees">
                <Input type="number" value={String(company.employees ?? 0)} onChange={(e) => updateCompany(company.id, { employees: Number(e.target.value) || 0 })} />
              </Field>
            </div>
          </div>
        </GlassCard>

        <GlassCard>
          <SectionHeader
            title="Locations & facilities"
            subtitle="Records can carry a facility; dashboards aggregate across them. Add or remove facilities freely — removing keeps history, it only limits new tagging."
            icon={<Warehouse size={16} />}
          />
          <div className="space-y-2.5">
            {company.facilities.map((f) => (
              <div key={f.id} className="rounded-xl border border-[#064E50]/12 bg-white/45 px-3.5 py-3 flex items-center gap-3">
                <span className="h-8 w-8 rounded-lg glossy-dot flex items-center justify-center text-[#064E50] shrink-0">
                  <MapPin size={14} />
                </span>
                <div className="min-w-0 flex-1">
                  <Input
                    value={f.name}
                    onChange={(e) => updateCompany(company.id, { facilities: company.facilities.map((x) => (x.id === f.id ? { ...x, name: e.target.value } : x)) })}
                    className="!h-8 !text-[12.5px] font-semibold"
                  />
                  <div className="text-[10.5px] text-brand-slate/60 mt-1 flex items-center gap-2">
                    <Input
                      value={f.kind}
                      onChange={(e) => updateCompany(company.id, { facilities: company.facilities.map((x) => (x.id === f.id ? { ...x, kind: e.target.value } : x)) })}
                      className="!h-6 !px-1.5 !text-[10.5px] !bg-transparent !border-transparent hover:!border-[#064E50]/15 max-w-[120px]"
                    />
                    {f.areaSqm ? <span className="num-tabular">{f.areaSqm.toLocaleString()} m²</span> : null}
                  </div>
                </div>
                {approvedRecords.some((r) => r.facilityId === f.id) ? (
                  <Badge tone="lime">in use</Badge>
                ) : (
                  <button
                    onClick={() => updateCompany(company.id, { facilities: company.facilities.filter((x) => x.id !== f.id) })}
                    className="text-[#F07867] hover:text-[#c0402e] p-1.5 rounded-lg hover:bg-[#F07867]/10 transition-colors"
                    aria-label="Remove facility"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            ))}
            <Button
              variant="glass"
              size="sm"
              onClick={() =>
                updateCompany(company.id, {
                  facilities: [...company.facilities, { id: uid(), name: "New location", kind: "Site", areaSqm: 0 }],
                })
              }
            >
              <Plus size={13} /> Add facility
            </Button>
          </div>
        </GlassCard>
      </div>

      <GlassCard className="mb-6">
        <SectionHeader
          title="Products & materials"
          subtitle="Comma-separated lists — used for report framing and the opportunity engine's pack selection."
          icon={<Factory size={16} />}
        />
        <div className="grid lg:grid-cols-3 gap-4">
          <Field label="Products" className="lg:col-span-1">
            <Input value={productsDraft} onChange={(e) => setProductsDraft(e.target.value)} placeholder="e.g. Fruit juice, Tomato paste" />
            <div className="flex items-center gap-2 mt-2">
              <Button
                size="sm"
                variant={productsDirty ? "primary" : "glass"}
                disabled={!productsDirty}
                onClick={() => {
                  updateCompany(company.id, { products: draft });
                  toast({ title: "Products updated", body: `${draft.length} product line${draft.length === 1 ? "" : "s"} in the profile.`, tone: "success" });
                }}
              >
                <CheckCircle2 size={13} /> Save products
              </Button>
              {productsDirty && <span className="text-[10.5px] text-[#F4B740] font-semibold">unsaved</span>}
            </div>
          </Field>
          <div className="lg:col-span-2 grid sm:grid-cols-2 gap-4">
            <Field label="Raw materials">
              <Input value={company.rawMaterials.join(", ")} onChange={(e) => updateCompany(company.id, { rawMaterials: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} />
            </Field>
            <Field label="Waste streams">
              <Input value={company.wasteStreams.join(", ")} onChange={(e) => updateCompany(company.id, { wasteStreams: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} />
            </Field>
            <Field label="Energy sources">
              <Input value={company.energySources.join(", ")} onChange={(e) => updateCompany(company.id, { energySources: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} />
            </Field>
            <Field label="Water sources">
              <Input value={company.waterSources.join(", ")} onChange={(e) => updateCompany(company.id, { waterSources: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} />
            </Field>
          </div>
        </div>
      </GlassCard>

      {/* industry context card */}
      <GlassCard>
        <SectionHeader
          title="Your industry workflow"
          subtitle={`The ${INDUSTRIES[company.industryId].name.toLowerCase()} checklist shaped your document stages — shown here for reference.`}
          icon={<Building2 size={16} />}
        />
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {INDUSTRIES[company.industryId].requirements
            .slice()
            .sort((a, b) => a.stage - b.stage)
            .map((r) => (
              <div key={r.id} className="rounded-xl border border-[#064E50]/10 bg-white/45 px-3.5 py-2.5">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="h-5 w-5 rounded-md bg-[#064E50]/10 text-[#064E50] text-[10px] font-bold flex items-center justify-center shrink-0">{r.stage}</span>
                  <span className={cn("text-[10px] font-bold uppercase tracking-[0.05em]", r.mandatory === "required" ? "text-[#c0402e]" : "text-brand-slate/55")}>
                    {r.mandatory}
                  </span>
                </div>
                <div className="text-[12px] font-semibold text-brand-ink leading-tight">{r.name}</div>
                <div className="text-[10px] text-brand-slate/55 mt-0.5">{STAGE_LABELS[r.stage]}</div>
              </div>
            ))}
        </div>
        <div className="text-[11px] text-brand-slate/60 mt-3">
          Reporting period: {monthLabel(company.periodStart.slice(0, 7))} – {monthLabel(company.periodEnd.slice(0, 7))} · currency {company.currency} ({company.currencySymbol}) · market {company.market}
        </div>
      </GlassCard>
    </div>
  );
}
