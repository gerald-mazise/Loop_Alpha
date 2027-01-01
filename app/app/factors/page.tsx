"use client";

/*
 * Emission Factors — the transparency page.
 * Every factor the engine can pick, with version/vintage/geography/basis and
 * its class: standard vs ILLUSTRATIVE. Company-confirmed overrides live in
 * workspace state and never edit the immutable library file.
 */
import { useMemo, useState } from "react";
import {
  BadgeCheck,
  BookLock,
  FlaskConical,
  Info,
  Plus,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { PageTitle, Badge, Button, GlassCard, SectionHeader, cn } from "@/components/ui/primitives";
import { Field, Input, Select, Textarea } from "@/components/ui/forms";
import { FACTORS, type EmissionFactor, type FactorClass } from "@/lib/calc/factors";
import { useStore } from "@/lib/store";
import { METRICS } from "@/lib/metrics";
import { fmtNum } from "@/lib/format";
import type { FactorOverride } from "@/lib/calc/factors";

function ClassChip({ f }: { f: EmissionFactor }) {
  if (f.factorClass === "standard") {
    return <Badge tone="lime"><BadgeCheck size={12} /> Standard</Badge>;
  }
  return <Badge tone="amber"><ShieldAlert size={12} /> Illustrative</Badge>;
}

const REVIEW_LABEL: Record<string, string> = {
  "verified-by-source": "Pointer-checked to a public source",
  illustrative: "Placeholder — replace before external use",
  "company-confirmed": "Company-confirmed (documented basis)",
};

export default function FactorsPage() {
  const overrides = useStore((s) => s.factorOverrides);
  const addOverride = useStore((s) => s.addFactorOverride);
  const removeOverride = useStore((s) => s.removeFactorOverride);
  const company = useStore((s) => s.companies.find((c) => c.id === s.currentCompanyId) ?? null);

  const [formOpen, setFormOpen] = useState(false);
  const [metric, setMetric] = useState("electricity.grid_kwh");
  const [value, setValue] = useState("");
  const [basis, setBasis] = useState("");
  const [openKey, setOpenKey] = useState<string | null>(null);

  /* metric options: every factor-backed metric + anything present in the registry */
  const metricOptions = useMemo(() => {
    const m = new Set<string>();
    for (const f of FACTORS) m.add(f.appliesMetric.split("|")[0]);
    return Array.from(m).sort();
  }, []);

  const overrideFor = (metricKey: string): FactorOverride | undefined => overrides.find((o) => o.metric === metricKey);

  const illustrativeCount = FACTORS.filter((f) => f.factorClass === "illustrative").length;

  return (
    <div className="space-y-6">
      <PageTitle
        title="Emission Factors"
        subtitle="The factor library is versioned and immutable. Company-confirmed replacements live beside it — never inside it — so any recalculated history resolves the same factors."
        actions={
          <Badge tone="amber">
            <ShieldAlert size={12} /> {illustrativeCount} illustrative of {FACTORS.length}
          </Badge>
        }
      />

      {/* honesty banner */}
      <div className="glass rounded-2xl p-4 border border-amber-300/50 bg-amber-50/40">
        <div className="flex gap-3 items-start">
          <div className="h-9 w-9 rounded-xl glossy-dot flex items-center justify-center text-[#8f6408] shrink-0">
            <Info size={17} />
          </div>
          <div className="min-w-0">
            <div className="text-[13px] font-semibold text-brand-ink">How factors are treated here</div>
            <p className="text-[12px] text-brand-slate/80 mt-0.5 leading-relaxed max-w-[720px]">
              <b>Standard</b> factors are widely used combustion/technical defaults. <b>Illustrative</b> factors are demo
              placeholders the platform flags wherever they are used — they must be replaced with jurisdiction-specific
              values before any external claim. A company-confirmed override changes the calculation for you AND is
              labelled as such in reports; it does not silently rewrite history.
            </p>
          </div>
        </div>
      </div>

      {/* ------------------- company-confirmed overrides ------------------- */}
      <GlassCard>
        <SectionHeader
          title="Company-confirmed overrides"
          subtitle="Applied on top of the library for this company only, with a documented basis. Every new calculation records the override version used."
          icon={<FlaskConical size={16} />}
          actions={
            <Button size="sm" variant="glass" onClick={() => setFormOpen((v) => !v)}>
              <Plus size={13} /> Add override
            </Button>
          }
          className={formOpen ? "mb-4" : undefined}
        />
        {formOpen && (
          <div className="rounded-xl border border-white/70 bg-white/60 p-4 mb-4">
            <div className="grid md:grid-cols-3 gap-3">
              <Field label="Metric to override">
                <Select value={metric} onChange={(e) => setMetric(e.target.value)}>
                  {metricOptions.map((m) => (
                    <option key={m} value={m}>{METRICS[m]?.label ?? m}</option>
                  ))}
                </Select>
              </Field>
              <Field label="New value (kgCO2e per unit)" hint={`Library unit: ${FACTORS.find((f) => f.appliesMetric.split("|")[0] === metric)?.unit ?? "unit"}`}>
                <Input inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} placeholder="e.g. 0.451" />
              </Field>
              <Field label="Basis (documented source)" required>
                <Input value={basis} onChange={(e) => setBasis(e.target.value)} placeholder="e.g. National utility 2025 published factor, URL/notice…" />
              </Field>
            </div>
            <Field label="Full basis note (stored with the run)" className="mt-3">
              <Textarea
                rows={2}
                value={basis}
                onChange={(e) => setBasis(e.target.value)}
                placeholder="Where does this number come from? Include document, publisher and vintage — vague bases are rejected mathematically by your own audit trail."
              />
            </Field>
            <div className="mt-3 flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => setFormOpen(false)}>Cancel</Button>
              <Button
                size="sm"
                disabled={!value || isNaN(Number(value)) || !basis.trim()}
                onClick={() => {
                  addOverride({
                    metric,
                    valueKgPerUnit: Number(value),
                    basis: basis.trim(),
                    at: Date.now(),
                  });
                  setValue("");
                  setBasis("");
                  setFormOpen(false);
                }}
              >
                Set override
              </Button>
            </div>
          </div>
        )}

        {overrides.length === 0 ? (
          <p className="text-[12.5px] text-brand-slate/70">No overrides — the library factors are in force as-is.</p>
        ) : (
          <div className="space-y-2">
            {overrides.map((o) => (
              <div key={o.metric} className="flex items-start justify-between gap-3 rounded-xl bg-white/55 border border-white/60 px-3.5 py-2.5">
                <div className="min-w-0">
                  <div className="text-[12.5px] font-semibold text-brand-ink">
                    {METRICS[o.metric]?.label ?? o.metric} → {fmtNum(o.valueKgPerUnit, 3)} kgCO2e/{FACTORS.find((f) => f.appliesMetric.split("|")[0] === o.metric)?.unit ?? "unit"}
                  </div>
                  <div className="text-[11px] text-brand-slate/65 mt-0.5 leading-snug">{o.basis}</div>
                  <div className="text-[10px] text-brand-slate/50 mt-0.5">Set {new Date(o.at).toLocaleString()} · company-confirmed</div>
                </div>
                <Button size="sm" variant="ghost" onClick={() => removeOverride(o.metric)} title="Withdraw override → back to library factor">
                  <Trash2 size={13} /> Withdraw
                </Button>
              </div>
            ))}
          </div>
        )}
      </GlassCard>

      {/* ------------------- the library itself ------------------- */}
      <GlassCard padded={false} className="overflow-hidden">
        <div className="p-5 pb-3">
          <SectionHeader
            title="Factor library"
            subtitle="Immutable by design. Every factor reports its geography, vintage, version and source basis."
            icon={<BookLock size={16} />}
            className="mb-0"
          />
        </div>
        <div className="border-t border-white/50">
          <div className="px-5 py-2 grid grid-cols-[1fr_120px_130px_110px_150px] gap-3 text-[10.5px] font-bold uppercase tracking-[0.07em] text-brand-slate/55 border-b border-white/40 bg-white/30">
            <span>Factor</span>
            <span>Metric</span>
            <span className="text-right">Value</span>
            <span>Class</span>
            <span>Review status</span>
          </div>
          {FACTORS.map((f) => {
            const metricKey = f.appliesMetric.split("|")[0];
            const ov = overrideFor(metricKey);
            const open = openKey === f.key;
            return (
              <div key={f.key} className="border-b border-white/40 last:border-b-0">
                <button
                  onClick={() => setOpenKey(open ? null : f.key)}
                  className={cn(
                    "w-full text-left px-5 py-2.5 grid grid-cols-[1fr_120px_130px_110px_150px] gap-3 items-center hover:bg-white/40 transition-colors",
                    open && "bg-white/50"
                  )}
                >
                  <span className="min-w-0">
                    <span className="block text-[12.5px] font-semibold text-brand-ink truncate">{f.name}</span>
                    <span className="block text-[10.5px] text-brand-slate/55 truncate">
                      {f.geography} · vintage {f.vintage} · v{f.version}
                    </span>
                  </span>
                  <span className="text-[11px] text-brand-slate/70 truncate">{METRICS[metricKey]?.shortLabel ?? metricKey}</span>
                  <span className="num-tabular text-right text-[12.5px] font-bold text-brand-ink">
                    {fmtNum(f.kgCO2ePerUnit, 3)} <span className="text-[10px] text-brand-slate/55 font-semibold">/{f.unit}</span>
                  </span>
                  <span><ClassChip f={f} /></span>
                  <span className="text-[10.5px] text-brand-slate/70 leading-tight">{REVIEW_LABEL[f.reviewStatus]}</span>
                </button>
                {open && (
                  <div className="px-5 pb-4 pt-2 bg-white/25 space-y-2">
                    <div className="grid md:grid-cols-3 gap-3">
                      <Field label="Source basis"><p className="text-[11.5px] text-[#3a4a4b] leading-snug">{f.basis}</p></Field>
                      <Field label="Methodology"><p className="text-[11.5px] text-[#3a4a4b] leading-snug">{f.methodology ?? "—"}</p></Field>
                      <Field label="Uncertainty"><p className="text-[11.5px] text-[#3a4a4b] leading-snug">{f.uncertainty ?? "—"}</p></Field>
                    </div>
                    {ov && (
                      <div className="rounded-xl bg-[#064E50]/8 border border-[#064E50]/15 px-3 py-2 text-[11.5px] text-brand-ink">
                        <b>This metric is overridden for your company:</b> {fmtNum(ov.valueKgPerUnit, 3)} kg/{FACTORS.find((x) => x.appliesMetric.split("|")[0] === metricKey)?.unit ?? "unit"} — {ov.basis}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </GlassCard>

      <p className="text-[11px] text-brand-slate/60 max-w-[720px]">
        Note: factors apply per approved record at calculation time. If a market override or company override changes,
        the NEXT calculation reflects it — preserved runs never silently restate what earlier runs produced.
        {company && <> This workspace is scoped to {company.name}.</>}
      </p>
    </div>
  );
}
