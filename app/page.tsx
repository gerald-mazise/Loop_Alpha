"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  Building2,
  GitMerge,
  Landmark,
  Leaf,
  Lightbulb,
  ListChecks,
  PlayCircle,
  Sparkles,
  Users,
} from "lucide-react";
import { Badge, Button, GlassCard, cn } from "@/components/ui/primitives";
import { Select } from "@/components/ui/forms";
import { LogoLockup, LogoMark } from "@/components/brand/Logo";
import { useStore } from "@/lib/store";
import { quickDemo, sampleDemo } from "@/lib/demo";
import { INDUSTRY_IDS, INDUSTRIES } from "@/lib/industries";
import { useEffect, useState } from "react";

/* the five connected layers — the architecture the platform is honest about */
const LAYERS = [
  {
    n: 1,
    icon: <Building2 size={17} />,
    name: "Business Evidence",
    body: "Your documents — bills, invoices, registers, declarations — become approved, reconciled records. Nothing is counted that you did not review and approve.",
    surfaces: "Data & Evidence · Reconciliation",
  },
  {
    n: 2,
    icon: <BarChart3 size={17} />,
    name: "Validated Intelligence",
    body: "One GHG inventory (dual Scope 2, all 15 Scope 3 categories, biogenic memo), resource metrics and data-quality scores — every figure carries its factor, version and evidence trail.",
    surfaces: "GHG Inventory · Emission Factors · Performance",
  },
  {
    n: 3,
    icon: <Lightbulb size={17} />,
    name: "Decision Intelligence",
    body: "Insights and opportunities derived from the evidence: what changed, what it costs, what it emits, what to do — with the computation chain shown, never hidden.",
    surfaces: "Overview insights · Opportunities · Compliance register",
  },
  {
    n: 4,
    icon: <Users size={17} />,
    name: "People & Responsibility",
    body: "Professional roles, a RACI matrix and a live work queue. Every insight can be assigned to a named owner; every assignment and completion is audited.",
    surfaces: "People & Accountability",
  },
  {
    n: 5,
    icon: <ListChecks size={17} />,
    name: "Action & Outcomes",
    body: "Completed tasks, funded projects and preserved calculation runs become tracked outcomes — the report pack shows what was decided, by whom, with what result.",
    surfaces: "Projects · Reports & Passport",
  },
];

const PILLARS = [
  {
    icon: <GitMerge size={16} />,
    title: "From everyday records to intelligence",
    body: "Invoices, bills, production logs, freight and supplier declarations become structured, validated environmental data — human approval at every step, conflicts surfaced instead of averaged.",
  },
  {
    icon: <Leaf size={16} />,
    title: "Full value-chain accounting",
    body: "Scope 1 groups, location & market-based Scope 2, all fifteen Scope 3 categories with honest data status, a biogenic memo ledger — and PCAF-style financed emissions for institutional profiles.",
  },
  {
    icon: <Sparkles size={16} />,
    title: "Circular & commercial decisions",
    body: "Waste-to-value, solar and efficiency cases with payback, NPV and IRR under conservative, base and optimistic scenarios — plus waste-route intelligence over the network page.",
  },
  {
    icon: <Landmark size={16} />,
    title: "Institutional readiness",
    body: "Financial profiles get the invested-emissions workspace; listed ones the ISSB-oriented disclosure pack; exporters the CBAM-relevant product evidence trail. Framework applicability is attribute-driven and stated with sources.",
  },
];

export default function Landing() {
  const companies = useStore((s) => s.companies);
  const hydrated = useStore((s) => s.hydrated);
  const setDemoMode = useStore((s) => s.setDemoMode);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [sampleIndustry, setSampleIndustry] = useState<string>("food");

  // Support ?demo=quick affiliate-style entry buttons
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("origin") === "investor") {
      // no-op marker for future analytics
    }
  }, []);

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* festive soft blobs */}
      <div aria-hidden className="pointer-events-none">
        <div className="absolute -top-40 -left-40 w-[520px] h-[520px] rounded-full bg-[#D9F7ED] blur-3xl opacity-70" />
        <div className="absolute top-[-80px] right-[-120px] w-[460px] h-[460px] rounded-full bg-[#12C7C4] blur-3xl opacity-[0.12]" />
        <div className="absolute bottom-[-160px] left-[30%] w-[560px] h-[420px] rounded-full bg-[#A8E600] blur-3xl opacity-[0.10]" />
      </div>

      <header className="relative z-10 max-w-[1180px] mx-auto px-6 pt-7 flex items-center justify-between">
        <LogoLockup />
        <div className="flex items-center gap-2">
          {companies.length > 0 && hydrated && (
            <Link href="/app">
              <Button variant="glass" size="sm">
                Workspace <ArrowRight size={13} />
              </Button>
            </Link>
          )}
          <Link href="/help">
            <Button variant="ghost" size="sm">Guided demo</Button>
          </Link>
        </div>
      </header>

      <main className="relative z-10 max-w-[1180px] mx-auto px-6">
        <div className="grid lg:grid-cols-[1.06fr_.94fr] gap-10 items-center pt-14 pb-10">
          <div>
            <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
              <Badge tone="lime" className="mb-4">
                <Sparkles size={11} /> Document-driven sustainability intelligence — now with full value-chain (Scope 3) depth
              </Badge>
              <h1 className="font-heading font-bold text-[38px] md:text-[46px] leading-[1.07] tracking-[-0.025em] text-brand-ink">
                Turn ordinary business documents into<span className="bg-[linear-gradient(90deg,#064E50,#12C7C4)] bg-clip-text text-transparent"> environmental &amp; financial intelligence.</span>
              </h1>
              <p className="mt-5 text-[15px] leading-relaxed text-brand-slate/85 max-w-[560px]">
                Loop Alpha works like an intelligent sustainability officer: it requests the right documents for
                your industry, extracts and validates the data, builds a complete GHG inventory — Scope 1, dual
                Scope 2 and all fifteen Scope 3 categories — then derives the savings, investment cases and
                circular economy opportunities hiding inside your operations, and puts every follow-up in front
                of a named owner.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link href="/onboarding">
                  <Button size="lg" className="pl-5">
                    <span className="h-2 w-2 rounded-full bg-white/80" />
                    Create a new company project <ArrowRight size={16} />
                  </Button>
                </Link>
                <Button
                  size="lg"
                  variant="glass"
                  onClick={async () => {
                    setBusy(true);
                    await quickDemo();
                    setBusy(false);
                    router.push("/app");
                  }}
                  disabled={busy || !hydrated}
                >
                  <PlayCircle size={17} /> {busy ? "Preparing…" : "Full demo (food processor)"}
                </Button>
              </div>

              <div className="mt-4 glass rounded-2xl p-3.5 flex flex-wrap items-center gap-2.5 max-w-[560px]">
                <span className="text-[12px] font-semibold text-brand-ink">Or explore a compact starter sample:</span>
                <Select
                  value={sampleIndustry}
                  onChange={(e) => setSampleIndustry(e.target.value)}
                  className="!h-9 !text-[12px] w-[190px]"
                >
                  {INDUSTRY_IDS.map((id) => (
                    <option key={id} value={id}>{INDUSTRIES[id].name}</option>
                  ))}
                </Select>
                <Button
                  size="sm"
                  onClick={async () => {
                    setBusy(true);
                    await sampleDemo(sampleIndustry);
                    setBusy(false);
                    router.push("/app");
                  }}
                  disabled={busy || !hydrated}
                >
                  Load sample <ArrowRight size={12} />
                </Button>
                <span className="text-[10.5px] text-brand-slate/60 w-full leading-snug">
                  Three months of clearly-labelled synthetic activity with screening defaults — enough to see the engine work, not enough to impersonate a complete dataset.
                </span>
              </div>

              <p className="mt-3 text-[11.5px] text-brand-slate/60 max-w-[520px] leading-relaxed">
                The full demo loads a pre-approved <strong>synthetic</strong> food processor so the destination is
                visible immediately. The guided path runs entirely on your own uploaded documents.
              </p>

              {companies.length > 0 && (
                <div className="mt-7 glass rounded-2xl p-4">
                  <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-brand-slate/60 mb-2.5">Your projects</div>
                  <div className="flex flex-wrap gap-2">
                    {companies.map((c) => (
                      <Link
                        key={c.id}
                        href="/app"
                        className="inline-flex items-center gap-2 rounded-xl border border-[#064E50]/12 bg-white/55 hover:border-[#12C7C4]/50 hover:bg-white/75 px-3 py-2 text-[12.5px] font-semibold text-brand-deep transition-all"
                        onClick={() => useStore.getState().setCurrentCompany(c.id)}
                      >
                        <LogoMark size={16} /> {c.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          </div>

          {/* Right visual panel */}
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="relative"
          >
            <div className="relative rounded-3xl overflow-hidden shadow-2xl border border-white/60">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/loop-alpha-lockup.png" alt="Loop Alpha brand" className="w-full block" />
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <GlassCard interactive={false} className="p-4">
                <div className="num-tabular font-heading font-bold text-[24px] text-brand-deep">7</div>
                <div className="text-[11.5px] text-brand-slate/75 font-medium leading-snug">Industries with tailored document workflows</div>
              </GlassCard>
              <GlassCard className="p-4">
                <div className="num-tabular font-heading font-bold text-[24px] text-brand-deep">15</div>
                <div className="text-[11.5px] text-brand-slate/75 font-medium leading-snug">Scope 3 categories, each with its own evidence path</div>
              </GlassCard>
            </div>
          </motion.div>
        </div>

        {/* Five connected layers — the architecture */}
        <div className="pb-4">
          <div className="flex items-end justify-between gap-4 mb-4">
            <div>
              <h2 className="font-heading font-bold text-[22px] text-brand-ink tracking-[-0.01em]">Five connected layers — one honest chain</h2>
              <p className="text-[12.5px] text-brand-slate/75 mt-1 max-w-[640px] leading-relaxed">
                Every workspace belongs to exactly one layer, and every layer feeds the next. An insight can only
                appear here if evidence produced it — and it can only finish the journey once a person has been
                answerable for it.
              </p>
            </div>
            <Badge tone="turq" className="hidden md:inline-flex">claims must trace to evidence</Badge>
          </div>
          <div className="grid md:grid-cols-5 gap-3">
            {LAYERS.map((l, i) => (
              <GlassCard key={l.n} className="p-4 relative">
                <div className="flex items-center gap-2 mb-2">
                  <span className="h-8 w-8 rounded-xl bg-[linear-gradient(135deg,#12C7C4,#064E50)] text-white text-[12px] font-bold flex items-center justify-center">{l.n}</span>
                  <span className="text-[#064E50]">{l.icon}</span>
                </div>
                <div className="font-heading font-bold text-[13.5px] text-brand-ink leading-snug">{l.name}</div>
                <p className="text-[11px] text-brand-slate/75 leading-relaxed mt-1.5">{l.body}</p>
                <div className="text-[9.5px] text-brand-slate/55 mt-2 uppercase tracking-[0.05em] font-semibold">{l.surfaces}</div>
                {i < LAYERS.length - 1 && (
                  <ArrowRight size={13} className="hidden md:block absolute -right-[9px] top-1/2 -translate-y-1/2 text-[#12C7C4] z-10" />
                )}
              </GlassCard>
            ))}
          </div>
        </div>

        {/* worked example chain */}
        <div className="pb-8">
          <div className="glass rounded-2xl p-4 md:p-5">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-brand-slate/60 mb-2.5">One worked example — the chain in motion</div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 text-[12px] font-medium">
              {[
                "October electricity bill approved (a real spike)",
                "Insight fires: +58% vs median · cost & stake shown",
                "Task raised for the Facility / Energy Manager",
                "Assigned & completed — cause logged",
                "Savings case updates the solar opportunity",
              ].map((step, i, arr) => (
                <span key={i} className="inline-flex items-center gap-2.5">
                  <span className={cn(
                    "rounded-full px-3 py-1.5",
                    i === 0 ? "bg-[#12C7C4]/14 text-[#04595b]" :
                    i === arr.length - 1 ? "bg-[#A8E600]/18 text-[#2e4d00]" :
                    "bg-[#064E50]/8 text-[#064E50]"
                  )}>
                    {i + 1}. {step}
                  </span>
                  {i < arr.length - 1 && <ArrowRight size={12} className="text-[#12C7C4]/70" />}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Pillars */}
        <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4 pb-16">
          {PILLARS.map((p) => (
            <GlassCard key={p.title} className="p-5">
              <div className="flex items-center gap-2.5">
                <span className="h-8 w-8 rounded-xl glossy-dot flex items-center justify-center text-[#064E50]">{p.icon}</span>
                <h3 className="font-heading font-semibold text-[14px] text-brand-ink leading-snug">{p.title}</h3>
              </div>
              <p className="text-[12.5px] text-brand-slate/80 leading-relaxed mt-3">{p.body}</p>
            </GlassCard>
          ))}
        </div>

        <footer className="pb-10 text-center text-[11px] text-brand-slate/55">
          <span className="inline-flex items-center gap-1.5">
            <LogoMark size={14} /> Loop Alpha v2.0 prototype — document-driven simulation. Synthetic sample
            companies are clearly labelled and never presented as verified evidence.
          </span>
        </footer>
      </main>
    </div>
  );
}
