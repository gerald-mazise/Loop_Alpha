/* ============================================================================
 * Loop Alpha — Sustainability Officer (deterministic Q&A engine)
 * Answers are computed ONLY from approved records / intel passed in.
 * Every answer carries its sources so nothing is ambiguous. When data is
 * missing, the officer says so and names the document that would unlock it.
 * ========================================================================== */
import type { Company, CompanyDoc, OperationalRecord } from "@/lib/domain";
import type { Intel } from "./intel";
import { derivedOpportunitySummaries } from "./opportunitySummaries";
import { fmtNum, fmtMoney } from "@/lib/format";

export interface OfficerContext {
  company: Company;
  intel: Intel;
  docs: CompanyDoc[];
  records: OperationalRecord[];
}

export interface OfficerAnswer {
  text: string;
  sources: string[];
}

const norm = (s: string) => s.toLowerCase().replace(/[?!.,]/g, " ").replace(/\s+/g, " ").trim();
const has = (q: string, ...words: string[]) => words.some((w) => q.includes(w));

export function answerQuestion(q: string, ctx: OfficerContext): OfficerAnswer {
  const Q = norm(q);
  const { company, intel } = ctx;
  const symbol = company.currencySymbol ?? "$";
  const months = intel.months;

  /* greetings */
  if (Q.length < 4 || has(Q, "hello", "hi ", "hey", "who are you", "what can you")) {
    return {
      text:
        `I'm the Loop Alpha Sustainability Officer for ${company.name}. I answer strictly from your approved documents and records — I never guess.\n\n` +
        `Right now I can see ${months.length} month${months.length === 1 ? "" : "s"} of data, ${intel.coverage.recordCount} approved records, and ${ctx.docs.filter((d) => d.status === "approved").length} approved documents. Try asking about ${months.length ? "electricity, emissions, water, waste, spend, your licences, or open data conflicts" : "what to upload first"}.`,
      sources: ["data & evidence state"],
    };
  }

  /* empty dataset */
  if (!months.length) {
    return {
      text:
        "There is no approved data yet, so I can't compute anything honestly. Start in Data & Evidence: upload an electricity bill, a production report and your licence. As soon as a document is approved, I can quote its figures — not before.",
      sources: ["coverage: no approved months"],
    };
  }

  /* ------------------------------ electricity ------------------------------ */
  if (has(Q, "electric", " kwh", "kwh", "power", "zesa", "grid")) {
    const total = intel.energy.gridKwh;
    const spend = intel.totals["electricity.spend"]?.total ?? 0;
    const tariff = total > 0 && spend > 0 ? fmtMoney(spend / total, symbol, 2) : null;
    const latest = months[months.length - 1];
    const last = intel.totals["electricity.grid_kwh"]?.byMonth[latest] ?? 0;
    return {
      text:
        `Approved bills total ${fmtNum(total)} kWh across ${months.length} months (avg ${fmtNum(total / months.length)}/month; latest ${monthName(latest)}: ${fmtNum(last)} kWh).` +
        (tariff ? ` The same bills record ${fmtMoney(spend, symbol)} — an effective ${tariff}/kWh.` : ` No spend-bearing bill is approved yet, so I can't quote a measured tariff — upload the actual bills.`) +
        (intel.energy.intensityPerT !== null ? ` That's ${fmtNum(intel.energy.intensityPerT, 1)} kWh per tonne of finished product.` : ""),
      sources: ["electricity.grid_kwh", "electricity.spend", "electricity bills"],
    };
  }

  /* ------------------------------ emissions ------------------------------ */
  if (has(Q, "emission", "carbon", "co2", "ghg", "footprint", "scope")) {
    const s2Share = intel.ghg.total > 0 ? Math.round((intel.ghg.scope2 / intel.ghg.total) * 100) : 0;
    return {
      text:
        `Total footprint for the period is ${fmtNum(intel.ghg.total, 1)} tCO2e — Scope 1 ${fmtNum(intel.ghg.scope1, 1)} t (fuels), Scope 2 ${fmtNum(intel.ghg.scope2, 1)} t (electricity, ≈${s2Share}%), Scope 3 ${fmtNum(intel.ghg.scope3, 1)} t (screening estimate).\n\n` +
        `Honesty notes: Scope 3 uses illustrative screening factors and the grid factor of ${intel.ghg.gridFactorUsed?.kgCO2ePerUnit} kg/kWh is an illustrative placeholder for ${company.market}. Both are flagged everywhere they appear; verified values would replace them. Screening does not include commuting, products in transport to customers or processing of sold products.`,
      sources: ["fuel records", "electricity.grid_kwh", "waste & water records", factorSource(company)],
    };
  }

  /* ------------------------------ diesel/generator ------------------------------ */
  if (has(Q, "diesel", "generator", "fuel")) {
    const diesel = intel.energy.dieselL;
    const invOnly = ctx.records.filter((r) => r.metric === "fuel.diesel_l" && r.evidence === "extracted").length;
    return {
      text:
        diesel > 0
          ? `Approved records show ${fmtNum(diesel)} L of diesel for the period. ${invOnly > 0 ? `${invOnly} record${invOnly === 1 ? "" : "s"} carry the invoice evidence class.` : ""} At the standard combustion factor this contributes about ${fmtNum((diesel * 2.68) / 1000, 1)} tCO2e to Scope 1.`
          : `I don't see approved diesel records yet. Upload fuel invoices or the generator log in Data & Evidence and I can answer precisely.`,
      sources: ["fuel.diesel_l", "fuel invoices / generator log"],
    };
  }

  /* ------------------------------ water ------------------------------ */
  if (has(Q, "water", " borehole", "effluent", "discharge")) {
    return {
      text:
        `Measured withdrawal is ${fmtNum(intel.water.withdrawal)} m³ (municipal ${fmtNum(intel.water.municipal)}, borehole ${fmtNum(intel.water.borehole)}). Discharge records show ${fmtNum(intel.water.discharge)} m³.` +
        (intel.water.reuseRatio !== null ? ` Circularity: ${Math.round(intel.water.reuseRatio * 100)}% of withdrawal is accounted for as discharge + recycled.` : "") +
        (intel.water.intensitySelf !== null ? ` That's ${fmtNum(intel.water.intensitySelf, 1)} m³ per tonne of output.` : ""),
      sources: ["water.municipal_m3", "water.borehole_m3", "water.discharge_m3", "water bills & abstraction log"],
    };
  }

  /* ------------------------------ waste ------------------------------ */
  if (has(Q, "waste", "organic", "landfill", "compost", "recycl")) {
    const remaining = Math.max(0, intel.waste.organicT - Math.min(intel.waste.divertedT, intel.waste.organicT));
    return {
      text:
        `Approved registers & invoices track ${fmtNum(intel.waste.totalT, 1)} t of waste streams. Organics: ${fmtNum(intel.waste.organicT, 1)} t, of which ${fmtNum(Math.min(intel.waste.divertedT, intel.waste.organicT), 1)} t has receipted diversion — ${fmtNum(remaining, 1)} t still leaves as waste.` +
        (intel.waste.recoveryRate !== null ? ` Overall recovery: ${Math.round(intel.waste.recoveryRate * 100)}%.` : "") +
        (remaining > 0 ? " There is a composting opportunity sized from exactly this gap — see Opportunities." : " Nice — your organics are fully diverted on paper and receipts."),
      sources: ["waste.organic_t", "waste.diverted_t", "waste invoices & register"],
    };
  }

  /* ------------------------------ money ------------------------------ */
  if (has(Q, "spend", "cost", "money", "tariff", "pay", "bill", "budget")) {
    return {
      text:
        `Approved bills and invoices record: energy ${fmtMoney(intel.financial.energySpend, symbol)}, water ${fmtMoney(intel.financial.waterSpend, symbol)}, waste disposal ${fmtMoney(intel.financial.wasteSpend, symbol)} — ${fmtMoney(intel.financial.totalTrackedSpend, symbol)} of tracked spend.` +
        (intel.supply.procurementSpend > 0 ? ` Supplier invoices add ${fmtMoney(intel.supply.procurementSpend, symbol)} of procurement.` : "") +
        (intel.energy.gridKwh > 0 && intel.financial.energySpend > 0 ? ` Effective energy tariff ≈ ${symbol}${(intel.financial.energySpend / intel.energy.gridKwh).toFixed(2)} per kWh over the period.` : ""),
      sources: ["electricity.spend", "water.spend", "waste.disposal_spend", "spend.procurement"],
    };
  }

  /* ------------------------------ compliance/licence ------------------------------ */
  if (has(Q, "licence", "license", "permit", "compliance", "ema", "expire", "valid")) {
    const licenceDocs = ctx.docs.filter((d) => d.docType.startsWith("evidence.") && d.status === "approved");
    const withDates = licenceDocs.filter((d) => d.extraction?.fields?.validTo);
    const byName = licenceDocs.map((d) => d.fileName.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ")).slice(0, 4);
    return {
      text: withDates.length
        ? `I can read expiry dates from ${withDates.length} approved document${withDates.length === 1 ? "" : "s"} (${withDates.map((d) => d.fileName).join(", ")}; valid until ${diterpValidTo(withDates.map((d) => String(d.extraction!.fields.validTo.display ?? d.extraction!.fields.validTo.value)))}). The compliance page tracks countdowns daily.`
        : `${licenceDocs.length ? `I hold ${licenceDocs.length} supporting document${licenceDocs.length === 1 ? "" : "s"} (${byName.join(", ")}) but none has a readable 'Valid to' field yet — they count as evidence-only.` : "No licence or permit documents are approved yet."} The checklist marks the EMA permit as required; without it the compliance score reflects the gap honestly.`,
      sources: ["evidence.* documents", "document checklist"],
    };
  }

  /* ------------------------------ conflicts ------------------------------ */
  if (has(Q, "conflict", "mismatch", "reconcil", "disagree", "trust")) {
    const conflicts = ctx.records.filter((r) => r.supersededByCheckId).length;
    return {
      text:
        `Loop Alpha cross-checks independent document pairs (bills vs registers, invoices vs logs). ${conflicts > 0 ? `${conflicts} of my records were superseded by your reconciliation decisions, which I keep on the audit trail.` : "No resolution has needed to supersede records so far."} Where sources disagree beyond 2% (critical at 15%), I stop dashboards from silently counting twice and surface the decision to you on the Reconciliation page.`,
      sources: ["reconciliation engine", "approved records + superseded audit trail"],
    };
  }

  /* ------------------------------ opportunities ------------------------------ */
  if (has(Q, "opportunit", "solar", "invest", "saving", "payback", "npv", "project", "compost")) {
    const list = derivedOpportunitySummaries(company, intel);
    if (!list.length)
      return { text: "No opportunities can be derived from the approved data yet — approve electricity, waste or water documents and the engine will have the inputs it needs.", sources: ["coverage"] };
    return {
      text:
        `From your approved data I derive ${list.length} option${list.length === 1 ? "" : "s"}:\n` +
        list.map((o) => `• ${o.title} — capex ≈ ${fmtMoney(o.capex, symbol)}, net ≈ ${fmtMoney(o.netAnnual, symbol)}/yr${o.flag ? " (contains an assumed price – flagged)" : ""}`).join("\n") +
        `\n\nEach one is stress-tested in the Opportunities page simulator (NPV/IRR/payback, three scenarios). These are estimates carrying their assumption labels — never quotes.`,
      sources: list.flatMap((o) => o.basedOn),
    };
  }

  /* ------------------------------ production ------------------------------ */
  if (has(Q, "production", "output", "tonne", "yield", "reject", "material")) {
    return {
      text:
        outputT(intel) > 0
          ? `Your approved production report shows ${fmtNum(outputT(intel), 1)} t of finished product over ${months.length} months${intel.materials.rejectsT > 0 ? `, plus ${fmtNum(intel.materials.rejectsT, 1)} t of rejects (${Math.round((intel.materials.rejectsT / (outputT(intel) + intel.materials.rejectsT)) * 1000) / 10}% reject rate)` : ""}. Material inputs approved: ${fmtNum(intel.materials.inputT, 1)} t + ${fmtNum(intel.materials.packagingT, 1)} t packaging.`
          : "No production report is approved yet — with it, I can compute intensities (kWh/t, m³/t, tCO2e/t) and material efficiency.",
      sources: ["production.output_t", "production.reject_t", "material.input_t", "packaging.input_t"],
    };
  }

  /* ------------------------------ data state ------------------------------ */
  if (has(Q, "data", "upload", "document", "missing", "gap", "coverage")) {
    const required = intel.coverage.metricsPresent.length;
    return {
      text:
        `State: ${ctx.docs.filter((d) => d.status === "approved").length} approved documents, ${intel.coverage.recordCount} approved records across ${required} recognised metric${required === 1 ? "" : "s"}. Fallback metrics (fleet estimate etc.) are labelled estimated rather than hidden. The biggest single unlock: production report for intensity, and spend-bearing bills to replace assumed tariffs.`,
      sources: ["Data & Evidence", "coverage metrics"],
    };
  }

  /* fallback — honest refusal */
  return {
    text:
      `I can only answer from your approved records, and I don't see a matching calculation for "${q}".\n\n` +
      `I can answer about: electricity & fuel · emissions & scopes · water · waste & diversion · spend & tariffs · licences & compliance · data conflicts · improvement opportunities · production & intensity. If the fact you need lives in a document I haven't been given, upload it in Data & Evidence — then I can quote it with full provenance.`,
    sources: ["capability map"],
  };
}

/* ------------------------------ helpers ------------------------------ */
function outputT(intel: Intel): number {
  return intel.materials.outputT;
}

function monthName(mm: string): string {
  const [y, m] = mm.split("-").map(Number);
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${names[(m ?? 1) - 1] ?? "?"} ${y}`;
}

function factorSource(company: Company): string {
  return `grid factor (${company.market ?? "Other"})`;
}

function diterpValidTo(values: string[]): string {
  const v = values[0] ?? "";
  const m = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  return v;
}
