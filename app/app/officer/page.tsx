"use client";

/*
 * AI Sustainability Officer — deterministic Q&A over approved data only.
 * The "AI" is deliberately rule-based: every answer is computed from the
 * intel engine and cites its sources; missing data earns an honest refusal
 * plus the document that would unlock it (no invented figures, no LLM).
 */
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Bot, Database, Eraser, MessageCircleHeart, Send, Sparkles, User } from "lucide-react";
import { PageTitle, Badge, Button, GlassCard, cn } from "@/components/ui/primitives";
import { useIntel } from "@/lib/calc/useIntel";
import { useStore, uid, useCompanyDocs } from "@/lib/store";
import { answerQuestion } from "@/lib/calc/officer";

const SUGGESTIONS = [
  "How much electricity did we use?",
  "What is our carbon footprint?",
  "Which data conflicts are open?",
  "What would solar payback look like?",
  "How much waste is still going to landfill?",
  "Are our licences still valid?",
  "What did we spend on energy?",
];

export default function OfficerPage() {
  const router = useRouter();
  const company = useStore((s) => s.companies.find((c) => c.id === s.currentCompanyId) ?? null);
  const hydrated = useStore((s) => s.hydrated);
  const demoMode = useStore((s) => s.demoMode);
  const chat = useStore((s) => s.chat);
  const addChat = useStore((s) => s.addChat);
  const clearChat = useStore((s) => s.clearChat);
  const docs = useCompanyDocs();
  const records = useStore((s) => s.records);
  const { intel } = useIntel();
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (hydrated && !company) router.replace("/onboarding?mode=workspace");
  }, [hydrated, company, router]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [chat.length, busy]);

  if (!hydrated || !company || !intel) return null;

  const send = (text: string) => {
    const q = text.trim();
    if (!q || busy) return;
    setInput("");
    addChat({ id: uid(), role: "user", text: q, at: Date.now() });
    setBusy(true);
    // deliberate small delay for conversational feel; answer itself is synchronous
    window.setTimeout(() => {
      const ans = answerQuestion(q, { company, intel, docs, records });
      addChat({ id: uid(), role: "officer", text: ans.text, sources: ans.sources, at: Date.now() });
      setBusy(false);
    }, 420);
  };

  return (
    <div>
      <PageTitle
        title="AI Sustainability Officer"
        subtitle="Ask anything about your data. The Officer computes answers from approved records only, cites sources, and refuses to invent what your documents don't cover."
        actions={
          <div className="flex items-center gap-2">
            <Badge tone={demoMode ? "amber" : "lime"}>{demoMode ? "Demo data — synthetic" : "Approved data"}</Badge>
            {chat.length > 0 && (
              <Button variant="ghost" size="sm" onClick={() => clearChat()}>
                <Eraser size={13} /> Clear chat
              </Button>
            )}
          </div>
        }
      />

      <div className="grid lg:grid-cols-[1fr_290px] gap-4 items-start">
        {/* chat column */}
        <GlassCard className="!p-0 overflow-hidden flex flex-col" padded={false}>
          <div className={cn("px-5 py-3.5 border-b border-[#064E50]/10 flex items-center gap-2.5 bg-white/40")}>
            <span className="h-9 w-9 rounded-xl glossy-dot flex items-center justify-center text-[#064E50]">
              <MessageCircleHeart size={17} />
            </span>
            <div className="min-w-0">
              <div className="font-heading font-semibold text-[13.5px]">Loop Alpha Officer</div>
              <div className="text-[10.5px] text-brand-slate/60">{intel.coverage.recordCount} approved records · {monthsLabel(intel)}</div>
            </div>
            <Badge tone="outline" className="ml-auto"><Sparkles size={10} /> rule-based, data-locked</Badge>
          </div>

          <div className="flex-1 px-5 py-4 space-y-4 min-h-[380px] max-h-[62vh] overflow-y-auto no-scrollbar">
            {chat.length === 0 && (
              <div className="space-y-2">
                <OfficerMsg
                  text={`Hello ${company.name.split(" ")[0]}. I can quote your approved figures, explain how each result is derived, and tell you honestly when data is missing. ${intel.coverage.recordCount > 0 ? "You have data approved — try one of the suggestions below." : "Your workspace is empty so far — upload your first documents in Data & Evidence, then come back."}`}
                  sources={["workspace state"]}
                />
              </div>
            )}
            {chat.map((m) =>
              m.role === "user" ? (
                <div key={m.id} className="flex justify-end">
                  <div className="max-w-[85%]">
                    <div className="rounded-2xl rounded-br-md bg-[#064E50] text-white px-4 py-2.5 text-[12.5px] leading-relaxed">
                      <div className="flex items-center gap-1.5 text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#7CDED9] mb-0.5">
                        <User size={10} /> You
                      </div>
                      {m.text}
                    </div>
                    <div className="text-right text-[9.5px] text-brand-slate/45 mt-1">{new Date(m.at).toLocaleTimeString()}</div>
                  </div>
                </div>
              ) : (
                <OfficerMsg key={m.id} text={m.text} sources={m.sources} />
              )
            )}
            {busy && (
              <div className="flex items-center gap-2 text-brand-slate/60 text-[12px] pl-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[#12C7C4] animate-bounce" style={{ animationDelay: "0ms" }} />
                <span className="h-1.5 w-1.5 rounded-full bg-[#12C7C4] animate-bounce" style={{ animationDelay: "120ms" }} />
                <span className="h-1.5 w-1.5 rounded-full bg-[#12C7C4] animate-bounce" style={{ animationDelay: "240ms" }} />
                <span className="ml-1.5">Computing from approved records…</span>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="px-4 pb-4 pt-2 border-t border-[#064E50]/10 bg-white/45">
            <div className="flex gap-2">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send(input);
                  }
                }}
                placeholder="Ask about energy, emissions, water, waste, spend, compliance…"
                className="flex-1 h-10 rounded-xl border border-[#064E50]/15 bg-white/80 px-3.5 text-[12.5px] text-brand-ink placeholder:text-brand-slate/40 focus:outline-none focus:border-[#12C7C4] focus:ring-2 focus:ring-[#12C7C4]/20"
              />
              <Button onClick={() => send(input)} disabled={!input.trim() || busy} className="shrink-0">
                <Send size={14} /> Send
              </Button>
            </div>
          </div>
        </GlassCard>

        {/* side rail */}
        <div className="space-y-3">
          <GlassCard className="!p-4">
            <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-brand-slate/70 mb-2">Try asking</div>
            <div className="space-y-1.5">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="w-full text-left rounded-lg border border-[#064E50]/10 bg-white/50 hover:bg-white/80 transition-all px-2.5 py-2 text-[11.5px] font-medium text-brand-slate/85 flex items-center gap-1.5 group"
                >
                  <span className="flex-1">{s}</span>
                  <ArrowUpRight size={11} className="text-[#064E50]/35 group-hover:text-[#12C7C4]" />
                </button>
              ))}
            </div>
          </GlassCard>

          <GlassCard className="!p-4">
            <div className="flex items-center gap-2 mb-2">
              <Database size={13} className="text-[#064E50]" />
              <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-brand-slate/70">Honesty contract</span>
            </div>
            <ul className="space-y-2 text-[11px] text-brand-slate/75 leading-snug">
              <li>· Answers quote <b>approved records</b> with their sources — never a hidden model.</li>
              <li>· Missing figure? I say what document unlocks it instead of estimating.</li>
              <li>· Assumed factors (tariffs, grid intensity) are flagged as illustrative in-line.</li>
              <li>· The answering engine is deterministic and inspectable — answers never come from a black-box language model.</li>
            </ul>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}

function OfficerMsg({ text, sources }: { text: string; sources?: string[] }) {
  return (
    <div className="flex gap-2.5 items-start">
      <span
        className="h-8 w-8 rounded-xl flex items-center justify-center shrink-0"
        style={{ background: "linear-gradient(135deg,#12C7C4,#0AA39F)", color: "#fff" }}
      >
        <Bot size={15} />
      </span>
      <div className="max-w-[88%]">
        <div className="glass rounded-2xl rounded-tl-md px-4 py-3 text-[12.5px] leading-relaxed text-brand-slate/90 whitespace-pre-line">
          {text}
        </div>
        {sources && sources.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1.5">
            {dedupe(sources).slice(0, 5).map((s) => (
              <span key={s} className="text-[9.5px] font-semibold px-1.5 py-0.5 rounded-full bg-[#064E50]/8 text-[#064E50]/80">
                {s}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function dedupe<T>(list: T[]): T[] {
  return Array.from(new Set(list));
}

function monthsLabel(intel: ReturnType<typeof useIntel>["intel"]): string {
  if (!intel || intel.months.length === 0) return "no months yet";
  const first = intel.months[0];
  const last = intel.months[intel.months.length - 1];
  return `${first} → ${last}`;
}
