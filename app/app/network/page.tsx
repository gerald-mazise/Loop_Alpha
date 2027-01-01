"use client";

/*
 * Circular Economy Network — measured flows (materials → product → recovery)
 * plus the partner evidence in approved documents. Advisory content is
 * labelled as advisory; volumes always come from approved records.
 */
import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  Coins,
  Database,
  FileText,
  Handshake,
  Package,
  Recycle,
  RotateCcw,
  Sprout,
  Truck,
  Users,
} from "lucide-react";
import { PageTitle, Badge, Button, GlassCard, SectionHeader, EmptyState, Stat, MiniQuality, cn } from "@/components/ui/primitives";
import { useIntel } from "@/lib/calc/useIntel";
import { useStore, useCompanyDocs } from "@/lib/store";
import { fmtNum, fmtMoney, fmtPct } from "@/lib/format";

export default function NetworkPage() {
  const router = useRouter();
  const company = useStore((s) => s.companies.find((c) => c.id === s.currentCompanyId) ?? null);
  const hydrated = useStore((s) => s.hydrated);
  const demoMode = useStore((s) => s.demoMode);
  const docs = useCompanyDocs();
  const { intel } = useIntel();

  useEffect(() => {
    if (hydrated && !company) router.replace("/onboarding?mode=workspace");
  }, [hydrated, company, router]);

  /* Partner evidence: docs that prove a counterparty relationship. */
  const partners = useMemo(() => {
    const groups: Record<string, (typeof docs)[number][]> = {};
    for (const d of docs.filter((x) => x.status === "approved")) {
      const bucket =
        d.docType === "waste.invoice" ? "Waste contractors"
        : d.docType === "waste.receipt" ? "Off-takers / recyclers"
        : d.docType === "evidence.certificate" ? "Certification bodies"
        : d.docType === "utility.electricity" || d.docType === "utility.water" ? "Utilities"
        : d.docType === "fuel.invoice" ? "Fuel suppliers"
        : null;
      if (!bucket) continue;
      (groups[bucket] ??= []).push(d);
    }
    return Object.entries(groups).map(([group, list]) => ({ group, docs: list }));
  }, [docs]);

  if (!hydrated || !company || !intel) return null;
  const symbol = company.currencySymbol ?? "$";
  const months = intel.months;
  if (!months.length) {
    return (
      <div>
        <PageTitle title="Circular Economy Network" />
        <EmptyState
          icon={<Recycle size={22} />}
          title="No approved data yet"
          body="Flow boards and partner evidence build from approved documents. Upload and process documents to populate them."
          action={<Button onClick={() => router.push("/app/data")}><Database size={15} /> Open Data &amp; Evidence</Button>}
        />
      </div>
    );
  }

  const inputT = intel.materials.inputT + intel.materials.packagingT;
  const outputT = intel.materials.outputT;
  const diverted = intel.waste.divertedT;
  const recoverable = intel.waste.organicT + intel.waste.generalT + intel.waste.recyclableT + intel.waste.hazardousT;
  const landfill = Math.max(0, intel.waste.generalT - 0) + Math.max(0, recoverable - diverted);
  const symbiosisValue = intel.waste.revenue;

  return (
    <div>
      <PageTitle
        title="Circular Economy Network"
        subtitle="A circular business keeps its materials in productive use. This page measures how far yours already goes — and lists the partners your documents already prove."
        actions={<Badge tone={demoMode ? "amber" : "lime"}>{demoMode ? "Demo data — synthetic" : "Approved data"}</Badge>}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <Stat icon={<Recycle size={15} />} label="Recovery rate" value={intel.waste.recoveryRate !== null ? fmtPct(Math.min(intel.waste.recoveryRate, 1.5), 0) : "—"} foot="diverted ÷ recoverable streams" tone="lime" />
        <Stat icon={<Sprout size={15} />} label="Organics diverted" value={fmtNum(diverted, 1)} unit="t" foot="off-take receipts" tone="turq" />
        <Stat icon={<RotateCcw size={15} />} label="Material efficiency" value={intel.materials.materialEfficiency !== null ? fmtPct(intel.materials.materialEfficiency, 0) : "—"} foot="output ÷ (output + inputs)" tone="teal" />
        <Stat icon={<Coins size={15} />} label="By-product revenue" value={symbiosisValue > 0 ? fmtMoney(symbiosisValue, symbol) : "not recorded"} foot={symbiosisValue > 0 ? "from offtake records" : "add sale records to track this"} tone="amber" />
      </div>

      {/* flow board */}
      <GlassCard className="mb-6">
        <SectionHeader
          title="Material flow, measured"
          subtitle="Every arrow is an approved-record figure for the period shown. Nothing is modelled."
          icon={<ArrowRight size={16} />}
        />
        <FlowBoard
          rows={[
            { icon: <Package size={13} />, label: "Raw materials in", value: `${fmtNum(intel.materials.inputT, 1)} t`, color: "#F4B740" },
            { icon: <Package size={13} />, label: "Packaging in", value: `${fmtNum(intel.materials.packagingT, 1)} t`, color: "#F4B740" },
            { icon: <FileText size={13} />, label: "Finished product out", value: `${fmtNum(outputT, 1)} t`, color: "#38B84A" },
            { icon: <FileText size={13} />, label: "Rejects / losses", value: `${fmtNum(intel.materials.rejectsT, 1)} t`, color: "#F07867" },
            { icon: <Sprout size={13} />, label: "Organics diverted", value: `${fmtNum(diverted, 1)} t`, color: "#A8E600" },
            { icon: <Recycle size={13} />, label: "Recyclables (kerbside value unknown)", value: `${fmtNum(intel.waste.recyclableT, 1)} t`, color: "#12C7C4" },
            { icon: <Truck size={13} />, label: "General waste hauled", value: `${fmtNum(intel.waste.generalT, 1)} t`, color: "#5c7a7c" },
          ]}
        />
        <div className="text-[11px] text-brand-slate/60 mt-2 leading-snug">
          Linearity gap: <b className="text-brand-ink">{fmtNum(Math.max(0, inputT - outputT), 1)} t</b> of inputs did not leave as product — that is where circular value hides.
        </div>
      </GlassCard>

      <div className="grid lg:grid-cols-2 gap-4 mb-6">
        <GlassCard>
          <SectionHeader title="Partners evidenced in your documents" subtitle="Counterparties extracted from approved invoices, receipts and certificates." icon={<Handshake size={16} />} />
          {partners.length === 0 ? (
            <div className="text-[12px] text-brand-slate/60">No partner documents approved yet — waste invoices, offtake receipts and certificates will populate this list.</div>
          ) : (
            <div className="space-y-3">
              {partners.map(({ group, docs: list }) => (
                <div key={group}>
                  <div className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-brand-slate/60 mb-1.5">{group}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {list.slice(0, 5).map((d) => (
                      <span key={d.id} className="inline-flex items-center gap-1 rounded-full px-2.5 h-[24px] text-[11px] font-semibold glass border-white/60 text-brand-deep">
                        <FileText size={10} className="text-[#064E50]/70" />
                        {docPartnerName(d.extraction, d.fileName)}
                      </span>
                    ))}
                    {list.length > 5 && <Badge tone="outline">+{list.length - 5} more</Badge>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </GlassCard>

        <GlassCard>
          <SectionHeader title="Build the network further" subtitle="Advisory — generic guidance, clearly not derived from your data." icon={<Users size={16} />} />
          <ul className="space-y-2.5 text-[12px] leading-snug text-brand-slate/80">
            <li className="flex gap-2"><Dot color="#A8E600" /><span><b>Exchange your residuals.</b> Organic pressings can feed a composter; clean PET/PAL scrap has bale value. One offtake agreement converts a disposal cost into a revenue line.</span></li>
            <li className="flex gap-2"><Dot color="#12C7C4" /><span><b>Co-invest with neighbours.</b> Shared water polishing or cold storage spreads capex — this prototype's simulator can model the split once partner volumes are on record.</span></li>
            <li className="flex gap-2"><Dot color="#F4B740" /><span><b>Ask suppliers for upstream data.</b> Ingredient and packaging footprints are scope 3 — real supplier factors replace the illustrative screening factors shown elsewhere.</span></li>
            <li className="flex gap-2"><Dot color="#38B84A" /><span><b>Formalise the offtake.</b> Receipts you approve here become the evidence trail buyers and auditors ask for.</span></li>
          </ul>
        </GlassCard>
      </div>

      <div className="grid md:grid-cols-3 gap-3">
        <MiniQuality icon={<Recycle size={14} />} label="Landfill residual" value={fmtNum(landfill, 1)} unit="t" note="General + diverted-gap tonnage from approved records, period total." />
        <MiniQuality icon={<Building2 size={14} />} label="Symbiosis potential" value={intel.waste.organicT > diverted ? "high" : "moderate"} note="Organics still leaving as waste signal a composting counterpart opportunity." />
        <MiniQuality icon={<Handshake size={14} />} label="Proven partners" value={String(partners.reduce((s, p) => s + Math.min(p.docs.length, 5), 0))} note="Distinct counterparties evidenced in approved documents." />
      </div>
    </div>
  );
}

/* ------------------------------ flow board ------------------------------ */
function FlowBoard({ rows }: { rows: Array<{ icon: React.ReactNode; label: string; value: string; color: string }> }) {
  return (
    <div className="grid md:grid-cols-3 gap-2.5">
      {rows.map((r) => (
        <div key={r.label} className="flex items-center gap-3 rounded-xl border border-[#064E50]/10 bg-white/45 px-3.5 py-3 hover:bg-white/70 transition-all group">
          <span className="h-8 w-8 rounded-xl flex items-center justify-center shrink-0" style={{ background: `${r.color}1f`, color: r.color === "#5c7a7c" ? "#465e60" : r.color }}>
            {r.icon}
          </span>
          <div className="min-w-0">
            <div className="text-[11.5px] font-semibold text-brand-slate/85 truncate">{r.label}</div>
            <div className={cn("num-tabular font-heading font-bold text-[14.5px]")} style={{ color: r.color === "#5c7a7c" ? "#465e60" : undefined }}>
              <span className="text-brand-ink">{r.value}</span>
            </div>
          </div>
          <ArrowRight size={13} className="ml-auto text-[#064E50]/30 group-hover:text-[#12C7C4] transition-colors shrink-0" />
        </div>
      ))}
    </div>
  );
}

function docPartnerName(extraction: { fields?: Record<string, { value?: unknown }> } | undefined | null, fallback: string): string {
  const f = extraction?.fields;
  const candidates = ["supplier", "contractor", "buyer", "issuer", "company", "utility"];
  for (const key of candidates) {
    const v = f?.[key]?.value;
    if (typeof v === "string" && v.trim()) return garmentCase(v);
  }
  return fallback.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ");
}

function garmentCase(s: string): string {
  const clean = s.trim().replace(/\s+/g, " ");
  return clean.length <= 26 ? clean : clean.slice(0, 24) + "…";
}

function Dot({ color }: { color: string }) {
  return <span className="mt-1.5 h-2.5 w-2.5 rounded-full shrink-0" style={{ background: color, boxShadow: `0 0 0 3px ${color}22` }} />;
}
