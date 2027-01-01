"use client";

/*
 * Help — how Loop Alpha works in 7 steps, the honesty contract, and
 * quick answers. Static educational content; product links route in-app.
 */
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Scale,
  Database,
  FileStack,
  GitMerge,
  Leaf,
  Lightbulb,
  MessageCircleHeart,
  Printer,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { PageTitle, Badge, GlassCard, SectionHeader, Dot } from "@/components/ui/primitives";
import { cn } from "@/components/ui/primitives";

const STEPS = [
  { icon: <Building2 size={15} />, title: "1 · Set your context", body: "Onboarding captures who you are, your country/market and your industry — the industry choice shapes the entire document checklist that follows.", href: "/app/business", link: "Business profile" },
  { icon: <FileStack size={15} />, title: "2 · Follow the checklist", body: "Seven stages list the documents this industry is expected to produce (bills, invoices, registers, permits). You can add anything via the general inbox, in any order.", href: "/app/data", link: "Data & Evidence" },
  { icon: <Database size={15} />, title: "3 · Real extraction, on device", body: "PDF/XLSX/CSV/DOCX are parsed in your browser — no cloud, no OCR. Photos and scans ask you to key the figures manually with the same provenance trail.", href: "/app/data", link: "Upload flow" },
  { icon: <ShieldCheck size={15} />, title: "4 · Human approval", body: "Nothing enters a dashboard before you review the extracted fields, rows and warnings and approve them. Records carry measured / extracted / estimated labels.", href: "/app/data", link: "Review & approve" },
  { icon: <GitMerge size={15} />, title: "5 · Reconcile honestly", body: "Where two independent documents report the same quantity, they're compared. Under 2% agreement they corroborate; beyond that you choose the defensible source — never a silent average.", href: "/app/reconciliation", link: "Reconciliation" },
  { icon: <Leaf size={15} />, title: "6 · Read your intelligence", body: "Overview, performance, financial, compliance and network pages compute only from approved, deduplicated data — with assumption flags inline.", href: "/app", link: "Overview" },
  { icon: <Lightbulb size={15} />, title: "7 · Decide & report", body: "Opportunities simulate investments (NPV/IRR/payback, 3 scenarios) from your measured data; Reports print and the Data Passport exports verifiable provenance.", href: "/app/opportunities", link: "Opportunities" },
];

const FAQ = [
  {
    q: "Why is there no OCR for scanned documents?",
    a: "OCR in this prototype class would silently corrupt figures — a misread kWh is worse than a keyed one. Manual keying keeps you in the verification loop and keeps provenance honest. Machine-readable files (PDF/XLSX/CSV) extract automatically.",
  },
  {
    q: "Why can't I just type numbers into dashboards?",
    a: "Loop Alpha is document-driven by design: every figure must trace to an approved source so footprints and reports survive scrutiny. The one legitimate shortcut is manual keying of a real image/scan, which keeps the document as source.",
  },
  {
    q: "What does 'illustrative factor' mean?",
    a: "Some conversion factors (grid intensity, upstream materials, waste) are screening placeholders until verified, market-specific values are supplied. They're flagged inline everywhere they're used and listed in Administration → factor table.",
  },
  {
    q: "What happens when two documents disagree?",
    a: "They're quarantined from dashboards until you decide on the Reconciliation page. Choosing a source marks the losing records superseded (kept in the audit trail, never deleted silently). Your decision and note are permanently on record.",
  },
  {
    q: "Is my data sent anywhere?",
    a: "No. Parsing runs in your browser; files live in IndexedDB on this device. The Data Passport is the export mechanism when you choose to share.",
  },
  {
    q: "How are savings promised?",
    a: "They aren't. Opportunities are derived from measured records with labelled assumptions, then stress-tested across conservative/realistic/optimistic scenarios. Unverified prices remain flagged until real quotes replace them.",
  },
];

export default function HelpPage() {
  return (
    <div>
      <PageTitle
        title="Help — how Loop Alpha works"
        subtitle="A document-driven sustainability workspace: you supply the evidence, Loop Alpha does the arithmetic and never the invention."
        actions={<Badge tone="outline"><Scale size={11} /> honesty-by-construction</Badge>}
      />

      <div className="grid lg:grid-cols-2 gap-4 mb-6">
        {STEPS.map((s) => (
          <GlassCard key={s.title} interactive className="group">
            <div className="flex items-start gap-3">
              <span className="h-9 w-9 rounded-xl glossy-dot flex items-center justify-center text-[#064E50] shrink-0">{s.icon}</span>
              <div className="min-w-0">
                <h3 className="font-heading font-semibold text-[13.5px] text-brand-ink">{s.title}</h3>
                <p className="text-[12px] text-brand-slate/78 leading-relaxed mt-1">{s.body}</p>
                <Link href={s.href} className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#0b8f8c] mt-2 group-hover:gap-2 transition-all">
                  {s.link} <ArrowRight size={11} />
                </Link>
              </div>
            </div>
          </GlassCard>
        ))}
      </div>

      <GlassCard className="mb-6">
        <SectionHeader
          title="The honesty contract"
          subtitle="What this prototype promises about every number it shows."
          icon={<ShieldCheck size={16} />}
        />
        <ul className="grid md:grid-cols-2 gap-2.5 text-[12px] leading-snug text-brand-slate/82">
          <li className="flex gap-2"><Dot color="#38B84A" /><span><b>Human approval.</b> Dashboards count only records you reviewed and approved.</span></li>
          <li className="flex gap-2"><Dot color="#12C7C4" /><span><b>Provenance.</b> Every record carries its source document (or an explicit estimated label).</span></li>
          <li className="flex gap-2"><Dot color="#F4B740" /><span><b>Flagged assumptions.</b> Illustrative factors are marked inline and listed centrally — never blended in as fact.</span></li>
          <li className="flex gap-2"><Dot color="#F07867" /><span><b>No silent averaging.</b> Conflicts are surfaced for a human decision; the audit trail is permanent.</span></li>
          <li className="flex gap-2"><Dot color="#064E50" /><span><b>On-device.</b> Parsing stays in your browser; nothing leaves without calling it an export.</span></li>
          <li className="flex gap-2"><Dot color="#A8E600" /><span><b>Synthetic = labelled.</b> Demo datasets are visibly badged as synthetic at every surface.</span></li>
        </ul>
      </GlassCard>

      <GlassCard>
        <SectionHeader title="Frequent questions" icon={<Zap size={16} />} />
        <div className="space-y-3">
          {FAQ.map((f) => (
            <details key={f.q} className="rounded-xl border border-[#064E50]/10 bg-white/45 px-4 py-3 group">
              <summary className="text-[12.5px] font-semibold text-brand-ink cursor-pointer list-none flex items-center justify-between gap-3">
                {f.q}
                <span className={cn("text-[#064E50]/40 transition-transform group-open:rotate-45")}>+</span>
              </summary>
              <p className="text-[12px] text-brand-slate/80 leading-relaxed mt-2">{f.a}</p>
            </details>
          ))}
        </div>
        <div className="flex items-center gap-2 mt-4 text-[11.5px] text-brand-slate/65">
          <Printer size={12} /> Tip: Reports → Print produces a clean A4 period report; the Data Passport (.json) is your verifiable machine-readable export.
          <Link href="/app/reports" className="text-[#0b8f8c] font-semibold">Open Reports</Link>
        </div>
      </GlassCard>
    </div>
  );
}
