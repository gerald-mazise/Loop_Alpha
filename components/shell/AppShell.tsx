"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  BarChart3,
  Building2,
  CalendarRange,
  Calculator,
  ChevronDown,
  CircleDot,
  ExternalLink,
  Factory,
  FileStack,
  GitMerge,
  HelpCircle,
  Landmark,
  LayoutDashboard,
  Leaf,
  Lightbulb,
  ListChecks,
  MessageCircleHeart,
  Network,
  Printer,
  RotateCcw,
  ScrollText,
  Settings,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { LogoLockup, LogoMark } from "@/components/brand/Logo";
import { Badge, Button, Kbd, cn } from "@/components/ui/primitives";
import { Select } from "@/components/ui/forms";
import { useStore } from "@/lib/store";
import { INDUSTRIES } from "@/lib/industries";
import { resetAll } from "@/lib/demo-admin";
import { Modal } from "@/components/ui/overlay";
import { ROLES, accessNav, roleLabel } from "@/lib/roles";
import type { RoleId } from "@/lib/domain";

export interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  group: "core" | "data" | "performance" | "decisions" | "outputs" | "system";
  requiresCompany?: boolean;
  badge?: "review" | "recon";
  /** Route only applies to this company profile (visibility guard). */
  profileOnly?: "financial";
}

export const NAV: NavItem[] = [
  { href: "/app", label: "Overview", icon: <LayoutDashboard size={17} />, group: "core" },
  { href: "/app/business", label: "My Business", icon: <Building2 size={17} />, group: "core", requiresCompany: true },
  { href: "/app/people", label: "People & Accountability", icon: <Users size={17} />, group: "core", requiresCompany: true },
  { href: "/app/data", label: "Data & Evidence", icon: <FileStack size={17} />, group: "data", requiresCompany: true },
  { href: "/app/audit", label: "Evidence & Audit Trail", icon: <ScrollText size={17} />, group: "data", requiresCompany: true },
  { href: "/app/reconciliation", label: "Reconciliation", icon: <GitMerge size={17} />, group: "data", requiresCompany: true },
  { href: "/app/ghg", label: "GHG Inventory", icon: <Factory size={17} />, group: "performance", requiresCompany: true },
  { href: "/app/performance", label: "Environmental Performance", icon: <Leaf size={17} />, group: "performance", requiresCompany: true },
  { href: "/app/factors", label: "Emission Factors", icon: <Calculator size={17} />, group: "performance", requiresCompany: true },
  { href: "/app/financial", label: "Financial Intelligence", icon: <BarChart3 size={17} />, group: "performance", requiresCompany: true },
  { href: "/app/compliance", label: "Compliance & Readiness", icon: <ShieldCheck size={17} />, group: "performance", requiresCompany: true },
  { href: "/app/opportunities", label: "Opportunities", icon: <Lightbulb size={17} />, group: "decisions", requiresCompany: true },
  { href: "/app/projects", label: "Actions & Projects", icon: <ListChecks size={17} />, group: "decisions", requiresCompany: true },
  { href: "/app/portfolio", label: "Financed Emissions", icon: <Landmark size={17} />, group: "decisions", requiresCompany: true, profileOnly: "financial" },
  { href: "/app/network", label: "Circular Economy Network", icon: <Network size={17} />, group: "decisions", requiresCompany: true },
  { href: "/app/reports", label: "Reports & Passport", icon: <Printer size={17} />, group: "outputs", requiresCompany: true },
  { href: "/app/officer", label: "AI Sustainability Officer", icon: <MessageCircleHeart size={17} />, group: "outputs", requiresCompany: true },
  { href: "/app/admin", label: "Administration", icon: <Settings size={17} />, group: "system" },
];

const GROUP_LABELS: Record<NavItem["group"], string> = {
  core: "Workspace",
  data: "Evidence",
  performance: "Intelligence",
  decisions: "Decisions",
  outputs: "Outputs",
  system: "System",
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const companies = useStore((s) => s.companies);
  const currentCompanyId = useStore((s) => s.currentCompanyId);
  const setCurrentCompany = useStore((s) => s.setCurrentCompany);
  const docs = useStore((s) => s.docs);
  const hydrated = useStore((s) => s.hydrated);
  const demoMode = useStore((s) => s.demoMode);
  const activePersona = useStore((s) => s.activePersona);
  const setActivePersona = useStore((s) => s.setActivePersona);
  const [companyOpen, setCompanyOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);

  const current = companies.find((c) => c.id === currentCompanyId) ?? null;
  const needsReview = docs.filter((d) => d.status === "extracted" || d.status === "manual-entry" || d.status === "error").length;

  const grouped = useMemo(() => {
    const out: Record<string, NavItem[]> = {};
    /* persona-filtered nav (persona null = full owner access) */
    const visible = accessNav(
      NAV.map((n) => ({ ...n, key: n.href === "/app" ? "overview" : n.href.slice(4) })),
      activePersona
    ) as NavItem[];
    for (const item of visible) {
      if (item.requiresCompany && !current) continue;
      if (item.profileOnly === "financial" && !current?.isFinancial) continue;
      (out[item.group] ??= []).push(item);
    }
    return out;
  }, [current, activePersona]);

  // Guard: no company -> onboarding
  useEffect(() => {
    if (hydrated && !current && pathname?.startsWith("/app") && pathname !== "/app/admin") {
      router.replace("/onboarding?mode=workspace");
    }
  }, [hydrated, current, pathname, router]);

  if (!hydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex items-center gap-3 text-brand-slate/70 text-sm font-medium animate-pulseSoft">
          <LogoMark size={26} /> Loading Loop Alpha workspace…
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex">
      {/* --------------------------- Rail --------------------------- */}
      <aside
        className={cn(
          "fixed lg:sticky top-0 z-50 h-screen w-[244px] shrink-0 glass-rail flex flex-col shadow-rail no-print",
          !navOpen && "hidden lg:flex"
        )}
      >
        <div className="px-4 pt-5 pb-4 border-b border-white/10">
          <LogoLockup dark />
        </div>

        {current && (
          <div className="px-3 pt-4">
            <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-white/45 mb-1.5 px-1">Opened in</div>
            <div className="relative">
              <button
                onClick={() => setCompanyOpen((v) => !v)}
                className="w-full bg-white/10 hover:bg-white/[0.16] border border-white/15 rounded-xl px-3 py-2.5 text-left transition-colors"
              >
                <div className="flex items-center gap-2">
                  <span className="h-7 w-7 rounded-lg bg-white/15 flex items-center justify-center text-white/80 shrink-0">
                    <Building2 size={14} />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[12.5px] font-bold text-white truncate">{current.name}</span>
                    <span className="block text-[10.5px] text-white/55 truncate">
                      {INDUSTRIES[current.industryId].name.split(" &")[0]} · {current.city}
                    </span>
                  </span>
                  <ChevronDown size={13} className={cn("text-white/60 transition-transform", companyOpen && "rotate-180")} />
                </div>
              </button>
              {companyOpen && (
                <div className="absolute left-0 right-0 mt-1.5 rounded-xl overflow-hidden border border-white/15 bg-[#043a3c]/95 backdrop-blur-xl shadow-2xl z-50">
                  {companies.map((cc) => (
                    <button
                      key={cc.id}
                      onClick={() => {
                        setCurrentCompany(cc.id);
                        setCompanyOpen(false);
                      }}
                      className={cn(
                        "w-full text-left px-3 py-2.5 text-[12px] flex items-center justify-between gap-2 hover:bg-white/10",
                        cc.id === currentCompanyId ? "text-[#A8E600] font-semibold" : "text-white/80"
                      )}
                    >
                      <span className="truncate">{cc.name}</span>
                      {cc.id === currentCompanyId && <span className="shrink-0">●</span>}
                    </button>
                  ))}
                  <Link
                    href="/onboarding"
                    className="w-full text-left px-3 py-2.5 text-[12px] flex items-center gap-2 border-t border-white/10 hover:bg-white/10 text-white/70"
                    onClick={() => setCompanyOpen(false)}
                  >
                    <Sparkles size={12} /> Add another project…
                  </Link>
                </div>
              )}
            </div>
            <div className="mt-2 px-1 flex items-center gap-1.5 text-[10.5px] text-white/55">
              <CalendarRange size={11} />
              <span className="truncate">
                {current.periodStart.slice(0, 7)} – {current.periodEnd.slice(0, 7)}
              </span>
              {demoMode && <Badge tone="lime" className="ml-auto">Demo</Badge>}
            </div>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-4">
          {Object.entries(grouped).map(([group, items]) => (
            <div key={group}>
              <div className="px-3 mb-1.5 text-[9.5px] font-bold uppercase tracking-[0.14em] text-white/35">
                {GROUP_LABELS[group as NavItem["group"]]}
              </div>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const active = pathname === item.href || (item.href !== "/app" && pathname?.startsWith(item.href));
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setNavOpen(false)}
                      className={cn(
                        "flex items-center gap-2.5 rounded-xl px-3 py-2 text-[12.5px] font-medium transition-all group relative",
                        active
                          ? "bg-white/[0.14] text-white"
                          : "text-white/60 hover:text-white hover:bg-white/[0.07]"
                      )}
                    >
                      {active && (
                        <motion.div
                          layoutId="navpill"
                          className="absolute left-0 top-1 bottom-1 w-[3px] rounded-full bg-[linear-gradient(180deg,#A8E600,#12C7C4)]"
                        />
                      )}
                      <span className={cn(active ? "text-white" : "text-white/55 group-hover:text-white/85")}>{item.icon}</span>
                      <span className="truncate flex-1">{item.label}</span>
                      {item.label === "Data & Evidence" && needsReview > 0 && (
                        <span className="h-[18px] min-w-[18px] px-1 rounded-full bg-[#F4B740] text-[10px] font-bold text-black flex items-center justify-center">
                          {needsReview}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-1.5">
          <Link
            href="/help"
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[12px] text-white/60 hover:text-white hover:bg-white/[0.07]"
          >
            <HelpCircle size={15} /> Guided demo & help
          </Link>
          <button
            onClick={() => setResetOpen(true)}
            className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-[12px] text-white/60 hover:text-white hover:bg-white/[0.07]"
          >
            <RotateCcw size={15} /> Reset demo environment
          </button>
          <div className="flex items-center gap-2.5 px-2 pt-2">
            <span className="h-8 w-8 rounded-full bg-[linear-gradient(135deg,#12C7C4,#0AA39F)] flex items-center justify-center text-white text-[11px] font-bold">
              {activePersona ? roleLabel(activePersona).split(" ").map((w) => w[0]).slice(0, 2).join("") : "MS"}
            </span>
            <div className="min-w-0">
              <div className="text-[11.5px] font-semibold text-white truncate">{activePersona ? roleLabel(activePersona) : "M. Sibanda"}</div>
              <div className="text-[9.5px] text-white/50">{activePersona ? "role workspace (prototype)" : "Sustainability Lead · full access"}</div>
            </div>
          </div>
          <div className="px-2 pb-1 pt-2">
            <Select
              value={activePersona ?? ""}
              onChange={(e) => setActivePersona((e.target.value || null) as RoleId | null)}
              className="!h-8 !text-[11.5px] border-white/15 bg-white/10 text-white"
              title="Role-based workspace (people layer prototype)"
            >
              <option value="">Full access (owner view)</option>
              {ROLES.map((r) => (
                <option key={r.id} value={r.id}>{r.label}</option>
              ))}
            </Select>
          </div>
        </div>
      </aside>

      {/* mobile nav toggle */}
      <button
        onClick={() => setNavOpen((v) => !v)}
        className="lg:hidden fixed bottom-4 left-4 z-[60] h-11 w-11 rounded-2xl glass-rail text-white shadow-xl flex items-center justify-center"
        aria-label="Menu"
        style={navOpen ? { left: 260 } : undefined}
      >
        {navOpen ? <X size={18} /> : <CircleDot size={18} />}
      </button>

      {/* --------------------------- Content --------------------------- */}
      <main className="flex-1 min-w-0 relative">
        <div className="relative z-10 px-4 md:px-8 py-6 md:py-8 max-w-[1340px] mx-auto">{children}</div>
      </main>

      {/* reset modal */}
      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset demo environment?"
        actions={
          <>
            <Button variant="glass" onClick={() => setResetOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                await resetAll();
                setResetOpen(false);
                router.push("/");
              }}
            >
              Reset everything
            </Button>
          </>
        }
      >
        <p className="text-[13px] text-brand-slate leading-relaxed">
          This clears <strong>all</strong> companies, uploaded documents, approved records, opportunities and
          projects from this browser. Downloaded document packs on your computer are not affected.
        </p>
      </Modal>
    </div>
  );
}
