"use client";

import { useCallback, useEffect, useMemo, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AnimatePresence, motion } from "framer-motion";
import {
  Apple,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  ClipboardList,
  Download,
  Factory,
  FileCheck2,
  Globe2,
  Hotel,
  Landmark,
  Leaf,
  LineChart,
  Loader2,
  Mountain,
  Package,
  Store,
  Truck,
  Sparkles,
} from "lucide-react";
import { Badge, Button, GlassCard, PageTitle, StepDots, cn } from "@/components/ui/primitives";
import { Field, Input, Select, Textarea } from "@/components/ui/forms";
import { LogoLockup } from "@/components/brand/Logo";
import { INDUSTRIES, INDUSTRY_IDS } from "@/lib/industries";
import type { IndustryId } from "@/lib/domain";
import { useStore, uid } from "@/lib/store";

/* Map icon key -> component (data file stays pure) */
import Link from "next/link";

const ICONS: Record<string, React.ReactNode> = {
  apple: <Apple size={20} />,
  factory: <Factory size={20} />,
  leaf: <Leaf size={20} />,
  mountain: <Mountain size={20} />,
  truck: <Truck size={20} />,
  hotel: <Hotel size={20} />,
  store: <Store size={20} />,
};

const CURRENCY_BY_COUNTRY: Record<string, string> = {
  Zimbabwe: "USD",
  Kenya: "KES",
  "South Africa": "ZAR",
  Nigeria: "NGN",
  India: "INR",
  "European Union": "EUR",
  Other: "USD",
};
const SYMBOL_BY_CURRENCY: Record<string, string> = {
  USD: "US$", ZAR: "R", EUR: "€", INR: "₹", KES: "KSh", GBP: "£", NGN: "₦",
};
const CURRENCIES = ["USD", "KES", "ZAR", "NGN", "EUR", "INR", "GBP"];

const formSchema = z.object({
  name: z.string().min(2, "Give the company a name"),
  country: z.string().min(2, "Select a country"),
  city: z.string().min(2, "City or operating location required"),
  description: z.string().min(10, "A one-line description helps the platform tailor checks"),
  employees: z.string().min(1, "At least 1").max(6, "Too large for this prototype"),
  products: z.string().min(3, "List main products (comma separated)"),
  operatingScale: z.string().min(3, "e.g. tonnes per year or fleet size"),
  periodStart: z.string().min(7),
  periodEnd: z.string().min(7),
  currency: z.string().min(2),
  energySources: z.string(),
  waterSources: z.string(),
  rawMaterials: z.string(),
  wasteStreams: z.string(),
  isFinancial: z.boolean().default(false),
  isListed: z.boolean().default(false),
  exportsTo: z.string().default(""),
});

type FormInput = z.input<typeof formSchema>;
type FormValues = z.infer<typeof formSchema>;

const STEPS = ["Industry", "Source", "Company profile", "Document pack", "Ready"];

export default function OnboardingPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="animate-pulse rounded-full h-12 w-12 bg-[#12C7C4]" /></div>}>
      <OnboardingInner />
    </Suspense>
  );
}

function OnboardingInner() {
  const search = useSearchParams();
  const mode = search.get("mode") ?? "standalone";
  const router = useRouter();
  const addCompany = useStore((s) => s.addCompany);
  const store = useStore();

  const [step, setStep] = useState(0);
  const [industry, setIndustry] = useState<IndustryId | null>(null);
  const [source, setSource] = useState<"synthetic" | "custom" | null>(null);
  const [packBusy, setPackBusy] = useState(false);
  const [packReady, setPackReady] = useState(false);
  const [packSize, setPackSize] = useState(0);

  const defaultsFor = useCallback((id: IndustryId | null) => {
    const syn = INDUSTRIES[id ?? "food"].syntheticCompany;
    return {
      name: syn.name,
      country: syn.country,
      city: syn.city,
      description: syn.description,
      employees: String(syn.employees),
      products: syn.products.join(", "),
      operatingScale: syn.operatingScale,
      periodStart: syn.periodStart,
      periodEnd: syn.periodEnd,
      currency: syn.currency,
      energySources: syn.energySources.join(", "),
      waterSources: syn.waterSources.join(", "),
      rawMaterials: syn.rawMaterials.join(", "),
      wasteStreams: syn.wasteStreams.join(", "),
      isFinancial: false,
      isListed: false,
      exportsTo: "",
    };
  }, []);
  const defaultForm = useMemo(() => defaultsFor(null), []);

  const form = useForm<FormInput, any, FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: defaultForm,
    mode: "onTouched",
  });

  /* Save & restore draft (localStorage) */
  const draftKey = "loopa.onboarding.draft.v1";
  useEffect(() => {
    try {
      const saved = localStorage.getItem(draftKey);
      if (saved) {
        const d = JSON.parse(saved) as { step: number; industry: IndustryId | null; source: string | null; values: Partial<FormValues> };
        if (d.step >= 0 && d.step < STEPS.length) setStep(d.step);
        if (d.industry && INDUSTRY_IDS.includes(d.industry)) setIndustry(d.industry);
        if (d.source === "synthetic" || d.source === "custom") setSource(d.source);
        if (d.values) form.reset({ ...defaultForm, ...d.values } as FormInput);
      }
    } catch { /* noop */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const learn = useCallback(() => {
    try {
      localStorage.setItem(draftKey, JSON.stringify({ step, industry, source, values: form.getValues() }));
    } catch { /* noop */ }
  }, [step, industry, source, form]);

  useEffect(() => {
    learn();
  }, [step, industry, source, learn]);

  const applyIndustryDefaults = (ind: IndustryId) => {
    setIndustry(ind);
    const syn = INDUSTRIES[ind].syntheticCompany;
    form.setValue("name", syn.name);
    form.setValue("country", syn.country);
    form.setValue("city", syn.city);
    form.setValue("description", syn.description);
    form.setValue("employees", String(syn.employees));
    form.setValue("products", syn.products.join(", "));
    form.setValue("operatingScale", syn.operatingScale);
    form.setValue("periodStart", syn.periodStart);
    form.setValue("periodEnd", syn.periodEnd);
    form.setValue("currency", syn.currency);
    form.setValue("energySources", syn.energySources.join(", "));
    form.setValue("waterSources", syn.waterSources.join(", "));
    form.setValue("rawMaterials", syn.rawMaterials.join(", "));
    form.setValue("wasteStreams", syn.wasteStreams.join(", "));
  };

  const generatePack = async () => {
    if (!industry) return;
    setPackBusy(true);
    try {
      const res = await fetch("/api/pack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ industryId: industry, companyName: form.getValues("name"), periodEnd: form.getValues("periodEnd") }),
      });
      if (!res.ok) throw new Error(await res.text().catch(() => "Pack generation failed"));
      const blob = await res.blob();
      setPackSize(blob.size);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `LoopAlpha-document-pack-${industry}-${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      setPackReady(true);
      store.toast({ title: "Document pack downloaded", body: "Unzip it, then upload the files from the Data & Evidence page.", tone: "success" });
    } catch (e) {
      store.toast({ title: "Could not generate pack", body: String(e instanceof Error ? e.message : e), tone: "error" });
    } finally {
      setPackBusy(false);
    }
  };

  const finish = (formValues: FormValues) => {
    if (!industry) return;
    const cfg = INDUSTRIES[industry];
    const country = formValues.country;
    const currency = CURRENCIES.includes(formValues.currency) ? formValues.currency : CURRENCY_BY_COUNTRY[country] ?? "USD";
    const company = {
      id: uid(),
      createdAt: Date.now(),
      name: formValues.name.trim(),
      industryId: industry,
      country,
      city: formValues.city.trim(),
      market: (["Zimbabwe", "Kenya", "Nigeria", "South Africa", "India", "European Union"].includes(country) ? country : "Other") as
        | "Zimbabwe" | "Kenya" | "South Africa" | "Nigeria" | "India" | "European Union" | "Other",
      description: formValues.description,
      employees: Number(formValues.employees) || 10,
      facilities: cfg.syntheticCompany.facilities,
      products: formValues.products.split(",").map((s) => s.trim()).filter(Boolean),
      operatingScale: formValues.operatingScale,
      periodStart: formValues.periodStart,
      periodEnd: formValues.periodEnd,
      energySources: splitList(formValues.energySources) as string[],
      waterSources: splitList(formValues.waterSources) as string[],
      rawMaterials: splitList(formValues.rawMaterials) as string[],
      wasteStreams: splitList(formValues.wasteStreams) as string[],
      currency,
      currencySymbol: SYMBOL_BY_CURRENCY[currency] ?? currency,
      isFinancial: formValues.isFinancial,
      isListed: formValues.isListed,
      exportsTo: formValues.exportsTo.split(",").map((s) => s.trim()).filter(Boolean),
      isSynthetic: source === "synthetic",
    };
    localStorage.removeItem(draftKey);
    addCompany(company);
    router.push("/app/data");
  };

  const watched = form.watch();

  return (
    <div className="min-h-screen relative overflow-hidden">
      <div aria-hidden className="pointer-events-none">
        <div className="absolute -top-44 -right-32 w-[560px] h-[560px] rounded-full bg-[#D9F7ED] blur-3xl opacity-70" />
        <div className="absolute bottom-[-180px] left-[-140px] w-[520px] h-[440px] rounded-full bg-[#12C7C4] blur-3xl opacity-[0.10]" />
      </div>

      <header className="relative z-10 max-w-[1180px] mx-auto px-6 pt-7 flex items-center justify-between">
        <Link href="/">
          <LogoLockup />
        </Link>
        <Badge tone="turq" >{mode === "workspace" ? "Add a project" : "New company project"}</Badge>
      </header>

      <main className="relative z-10 max-w-[1180px] mx-auto px-6 py-10">
        <div className="flex items-center justify-between mb-6">
          <div>
            <PageTitle
              title={STEPS[step] === "Ready" ? "Workspace ready" : `Step ${step + 1}: ${STEPS[step]}`}
              subtitle={
                [
                  "Choose the industry your company operates in. This shapes the whole document workflow, metrics and opportunities.",
                  "Use a preconfigured sample company, or enter your own profile.",
                  "Tell Loop Alpha about the company so the platform can tailor document requests and calculations.",
                  "Generate the sample document pack for this industry and upload it from your computer.",
                  "Your company project is ready — the guided document checklist is waiting in Data & Evidence.",
                ][step]
              }
            />
          </div>
          <StepDots steps={STEPS.length} current={step} />
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.28 }}
          >
            {step === 0 && (
              <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4 max-w-[980px]">
                {INDUSTRY_IDS.map((id) => {
                  const cfg = INDUSTRIES[id];
                  const active = industry === id;
                  return (
                    <button
                      key={id}
                      onClick={() => applyIndustryDefaults(id)}
                      className={cn(
                        "glass rounded-2xl p-5 text-left transition-all hover:-translate-y-0.5 hover:shadow-cardhover relative",
                        active && "ring-2 ring-[#12C7C4] shadow-cardhover"
                      )}
                    >
                      {active && (
                        <span className="absolute top-3.5 right-3.5 h-6 w-6 rounded-full bg-[#12C7C4] text-white flex items-center justify-center">
                          <Check size={13} />
                        </span>
                      )}
                      <span className="h-11 w-11 rounded-2xl glossy-dot flex items-center justify-center text-[#064E50] mb-3">
                        {ICONS[cfg.icon]}
                      </span>
                      <div className="font-heading font-bold text-[14px] text-brand-ink leading-snug">{cfg.name}</div>
                      <div className="text-[11.5px] text-brand-slate/75 mt-1.5 leading-relaxed">{cfg.typicalOperations}</div>
                      <Badge tone="outline" className="mt-3">
                        {cfg.requirements.length} document types
                      </Badge>
                    </button>
                  );
                })}
              </div>
            )}

            {step === 1 && (
              <div className="grid md:grid-cols-2 gap-4 max-w-[860px]">
                <button
                  onClick={() => setSource("synthetic")}
                  className={cn(
                    "glass rounded-2xl p-6 text-left transition-all hover:-translate-y-0.5 hover:shadow-cardhover relative",
                    source === "synthetic" && "ring-2 ring-[#12C7C4] shadow-cardhover"
                  )}
                >
                  {source === "synthetic" && (
                    <span className="absolute top-3.5 right-3.5 h-6 w-6 rounded-full bg-[#12C7C4] text-white flex items-center justify-center">
                      <Check size={13} />
                    </span>
                  )}
                  <span className="h-11 w-11 rounded-2xl glossy-dot flex items-center justify-center text-[#064E50] mb-3">
                    <Sparkles size={19} />
                  </span>
                  <div className={cn(
                    "font-heading font-bold text-[15px]",
                    source === "synthetic" && "text-[#064E50]"
                  )}>Preconfigured synthetic company</div>
                  <p className="text-[12.5px] text-brand-slate/75 mt-2 leading-relaxed">
                    Start with a realistic sample company for the selected industry — pre-filled profile, a
                    downloadable document pack and a deliberate reconciliation story. You can edit all profile
                    fields.
                  </p>
                </button>
                <button
                  onClick={() => {
                    setSource("custom");
                    form.reset(defaultsFor(industry));
                  }}
                  className={cn(
                    "glass rounded-2xl p-6 text-left transition-all hover:-translate-y-0.5 hover:shadow-cardhover relative",
                    source === "custom" && "ring-2 ring-[#12C7C4] shadow-cardhover"
                  )}
                >
                  {source === "custom" && (
                    <span className="absolute top-3.5 right-3.5 h-6 w-6 rounded-full bg-[#12C7C4] text-white flex items-center justify-center">
                      <Check size={13} />
                    </span>
                  )}
                  <span className="h-11 w-11 rounded-2xl glossy-dot flex items-center justify-center text-[#064E50] mb-3">
                    <Building2 size={19} />
                  </span>
                  <div className={cn(
                    "font-heading font-bold text-[15px]",
                    source === "custom" && "text-[#064E50]"
                  )}>Enter my own company</div>
                  <p className="text-[12.5px] text-brand-slate/75 mt-2 leading-relaxed">
                    Create your own project: type your company profile and still download an industry-shaped
                    document pack (with sample data renamed to your company) or use your own real documents.
                  </p>
                </button>
              </div>
            )}

            {step === 2 && (
              <form
                onSubmit={form.handleSubmit(() => setStep(3))}
                className="grid md:grid-cols-2 gap-x-5 gap-y-4 max-w-[1000px]"
              >
                <Field label="Company name" required error={form.formState.errors.name?.message}>
                  <Input {...form.register("name")} placeholder="Company (Private) Ltd" />
                </Field>
                <Field label="Country of operation" required error={form.formState.errors.country?.message}>
                  <Select
                    {...form.register("country")}
                    onChange={(e) => {
                      form.setValue("country", e.target.value);
                      form.setValue("currency", CURRENCY_BY_COUNTRY[e.target.value] ?? "USD");
                    }}
                  >
                    {["Zimbabwe", "Kenya", "Nigeria", "South Africa", "India", "European Union", "Other"].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="City / operating location" required error={form.formState.errors.city?.message}>
                  <Input {...form.register("city")} placeholder="City, Province" />
                </Field>
                <Field label="Currency" required>
                  <Select {...form.register("currency")}>
                    {CURRENCIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Business description" required className="md:col-span-2" error={form.formState.errors.description?.message}>
                  <Textarea {...form.register("description")} placeholder="What does the company make or do?" />
                </Field>
                <Field label="Number of employees" required error={form.formState.errors.employees?.message}>
                  <Input type="number" min={1} {...form.register("employees")} />
                </Field>
                <Field label="Main products or services (comma separated)" required error={form.formState.errors.products?.message}>
                  <Input {...form.register("products")} placeholder="Product A, Product B" />
                </Field>
                <Field label="Annual operating scale" required error={form.formState.errors.operatingScale?.message}>
                  <Input {...form.register("operatingScale")} placeholder="e.g. 11,400 t raw produce / year" />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Reporting period start" required error={form.formState.errors.periodStart?.message}>
                    <Input type="date" {...form.register("periodStart")} />
                  </Field>
                  <Field label="Reporting period end" required error={form.formState.errors.periodEnd?.message}>
                    <Input type="date" {...form.register("periodEnd")} />
                  </Field>
                </div>
                <Field label="Main energy sources (comma separated)">
                  <Input {...form.register("energySources")} />
                </Field>
                <Field label="Main water sources (comma separated)">
                  <Input {...form.register("waterSources")} />
                </Field>
                <Field label="Main raw materials (comma separated)">
                  <Input {...form.register("rawMaterials")} />
                </Field>
                <Field label="Major waste streams (comma separated)">
                  <Input {...form.register("wasteStreams")} />
                </Field>
                <div className="md:col-span-2 glass rounded-2xl p-4">
                  <div className="text-[11px] font-bold uppercase tracking-[0.07em] text-brand-slate/60 mb-3">
                    Institutional &amp; disclosure profile — drives which workspaces unlock
                  </div>
                  <div className="grid md:grid-cols-2 gap-x-5 gap-y-3">
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        {...form.register("isFinancial")}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[#12C7C4]"
                      />
                      <span>
                        <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-brand-ink"><Landmark size={13} className="text-[#064E50]" /> Financial institution</span>
                        <span className="block text-[11px] text-brand-slate/70 leading-relaxed mt-0.5">Owns loans or investments — unlocks the Financed Emissions workspace (PCAF attribution, Category 15).</span>
                      </span>
                    </label>
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        {...form.register("isListed")}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[#12C7C4]"
                      />
                      <span>
                        <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-brand-ink"><LineChart size={13} className="text-[#064E50]" /> Listed, or preparing to list</span>
                        <span className="block text-[11px] text-brand-slate/70 leading-relaxed mt-0.5">Adds the ISSB-oriented disclosure pack to the report bundle.</span>
                      </span>
                    </label>
                    <Field label="Export destinations (comma separated — optional)" className="md:col-span-2">
                      <Input {...form.register("exportsTo")} placeholder="e.g. European Union, United Kingdom — drives CBAM-relevant product evidence" />
                    </Field>
                  </div>
                  <div className="flex items-start gap-1.5 mt-3 text-[10.5px] text-brand-slate/65 leading-relaxed">
                    <Globe2 size={11} className="shrink-0 mt-0.5 text-[#12C7C4]" />
                    <span>You can change all of this later in <strong>Admin &amp; Profile</strong>; framework applicability updates immediately.</span>
                  </div>
                </div>
                <div className="md:col-span-2 flex items-center gap-3">
                  <Button type="button" variant="glass" onClick={() => setStep(1)}>
                    <ArrowLeft size={15} /> Back
                  </Button>
                  <Button type="submit">
                    Continue to document pack <ArrowRight size={15} />
                  </Button>
                </div>
              </form>
            )}

            {step === 3 && industry && (
              <div className="max-w-[900px]">
                <GlassCard className="p-6">
                  <div className="flex items-start gap-4">
                    <span className="h-12 w-12 rounded-2xl glossy-dot flex items-center justify-center text-[#064E50] shrink-0">
                      <ClipboardList size={22} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-heading font-bold text-[16px]">Industry document pack</h3>
                      <p className="text-[12.5px] text-brand-slate/75 mt-1 leading-relaxed">
                        Generates a ZIP containing <strong>{INDUSTRIES[industry].requirements.length}</strong> realistic
                        document templates for <strong>{watched.name}</strong> — utility bills, production reports,
                        purchase invoices, waste records, permits and more (PDF, XLSX, CSV) — plus a README,
                        checklist and suggested upload sequence. Unzip it and upload the files from your computer.
                      </p>
                      <div className="mt-4 flex flex-wrap items-center gap-3">
                        <Button onClick={generatePack} disabled={packBusy}>
                          {packBusy ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
                          {packBusy ? "Building pack…" : packReady ? "Download again" : "Generate & download ZIP"}
                        </Button>
                        {packReady && <Badge tone="lime"><FileCheck2 size={11} /> Pack ready ({Math.round(packSize / 1024)} KB)</Badge>}
                      </div>
                    </div>
                  </div>
                </GlassCard>

                <div className="mt-4 flex items-center gap-3">
                  <Button variant="glass" onClick={() => setStep(2)}>
                    <ArrowLeft size={15} /> Back
                  </Button>
                  <Button variant="glass" onClick={() => setStep(4)}>
                    Skip download — continue <ArrowRight size={15} />
                  </Button>
                  {packReady && (
                    <Button onClick={() => setStep(4)}>
                      I have the pack — continue <ArrowRight size={15} />
                    </Button>
                  )}
                </div>
              </div>
            )}

            {step === 4 && industry && (
              <div className="max-w-[900px]">
                <GlassCard className="p-6">
                  <div className="flex items-start gap-4">
                    <span className="h-12 w-12 rounded-2xl glossy-dot flex items-center justify-center text-[#064E50] shrink-0">
                      <Package size={21} />
                    </span>
                    <div>
                      <h3 className="font-heading font-bold text-[16px]">{watched.name}</h3>
                      <p className="text-[12.5px] text-brand-slate/75 mt-1 max-w-[540px] leading-relaxed">
                        {INDUSTRIES[industry].syntheticCompany.city}, {watched.country} · {INDUSTRIES[industry].name}
                        {source === "synthetic" && " · preconfigured sample company"}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center gap-3">
                    <Button
                      onClick={form.handleSubmit(finish)}
                      size="lg"
                    >
                      Open workspace &amp; document checklist <ArrowRight size={16} />
                    </Button>
                    <Button variant="ghost" onClick={() => setStep(3)}>
                      <ArrowLeft size={15} /> Back
                    </Button>
                  </div>
                </GlassCard>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="mt-8 flex justify-between max-w-[900px]">
          {step > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setStep((s) => Math.max(0, s - 1))}>
              <ArrowLeft size={13} /> Previous step
            </Button>
          )}
          {step < 2 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                if (step === 0 && !industry) {
                  store.toast({ title: "Pick an industry first", tone: "warn" });
                  return;
                }
                if (step === 1 && !source) {
                  store.toast({ title: "Choose how to create the company", tone: "warn" });
                  return;
                }
                setStep((s) => s + 1);
              }}
            >
              Next <ArrowRight size={13} />
            </Button>
          )}
        </div>
      </main>
    </div>
  );
}

function splitList(s: string): string[] {
  return (s ?? "").split(",").map((x) => x.trim()).filter(Boolean);
}
