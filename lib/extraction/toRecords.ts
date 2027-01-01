/* ============================================================================
 * Loop Alpha — Approved-record builder
 * Converts a reviewed RawExtraction (fields/rows possibly edited by the user)
 * into OperationalRecord objects. Runs at "Approve" time. Metric mapping is
 * centralised here so dashboards and reconciliation read clean data.
 * ========================================================================== */
import type { Company, CompanyDoc, ExtractedRow, OperationalRecord, RawExtraction } from "@/lib/domain";
import { METRICS } from "@/lib/metrics";
import { RecordFactory } from "@/lib/synthetic/toRecordFactory";

type AnyRow = ExtractedRow;

function num(v: unknown): number | undefined {
  if (v === undefined || v === null) return undefined;
  if (typeof v === "number") return isFinite(v) ? v : undefined;
  const c = String(v).replace(/[,\s]/g, "").match(/-?\d+(\.\d+)?/)?.[0];
  const n = c !== undefined ? Number(c) : NaN;
  return isFinite(n) ? n : undefined;
}

function monthOf(fields: Record<string, string | number | undefined>, fallback?: string): string | undefined {
  const m = fields.month ?? fields.period ?? fields.date;
  if (typeof m === "string" && /^\d{4}-\d{2}$/.test(m.slice(0, 7))) return m.slice(0, 7);
  return fallbackMonth(fallback);
}
function fallbackMonth(s?: string): string | undefined {
  if (!s) return undefined;
  const iso = s.match(/(\d{4})-(\d{2})-\d{2}/);
  if (iso) return `${iso[1]}-${iso[2]}`;
  const ym = s.match(/^(\d{4})-(\d{2})$/);
  if (ym) return `${ym[1]}-${ym[2]}`;
  const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const mm = s.toLowerCase().match(/([a-z]{3})/);
  if (mm) {
    const idx = months.indexOf(mm[1]);
    if (idx >= 0) return `2026-${String(idx + 1).padStart(2, "0")}`;
  }
  return undefined;
}

export interface BuildResult {
  records: Omit<OperationalRecord, "companyId" | "status" | "createdAt">[];
  skipped: string[];
}

export function buildRecordsFromExtraction(
  doc: CompanyDoc,
  extraction: RawExtraction,
  company: Company
): BuildResult {
  const factory = new RecordFactory(company, "extracted");
  const records: BuildResult["records"] = [];
  const skipped: string[] = [];
  const docName = doc.fileName;
  const docId = [doc.id];

  const push = (args: {
    metric: string;
    value: number | undefined;
    month?: string;
    amount?: number;
    evidence?: OperationalRecord["evidence"];
    notes?: string;
  }) => {
    const def = METRICS[args.metric];
    if (!args.value || !isFinite(args.value) || args.value === 0) {
      if (args.value === undefined) skipped.push(`${args.metric}: no value`);
    }
    if (!def) {
      skipped.push(`${args.metric}: unknown metric`);
      return;
    }
    // For qty records, month can fall back to extraction period or current month
    const month = args.month ?? monthOf({}, undefined) ?? fallbackMonth(doc.uploadedAt ? new Date(doc.uploadedAt).toISOString() : undefined);
    if (args.value === undefined || !isFinite(args.value)) return;
    records.push({
      id: `rec-${doc.id}-${args.metric}-${month}`,
      metric: args.metric,
      value: args.value,
      amount: args.amount,
      currency: company.currency,
      month: month ?? "2026-01",
      sourceDocIds: docId,
      sourceDocName: docName,
      evidence: args.evidence ?? "extracted",
      approvedAt: Date.now(),
      isSynthetic: company.isSynthetic,
      notes: args.notes,
    });
  };

  const fx = extraction.fields;
  const r = fx as unknown as Record<string, import("@/lib/domain").ExtractedField | undefined>;
  const getNum = (key: string) => num(r[key]?.value);

  switch (doc.docType) {
    case "utility.electricity": {
      const kwh = getNum("kwh");
      const amount = getNum("amount");
      const month = fallbackMonth(String(r["period"]?.value ?? "")) ?? fallbackMonth(doc.uploadedAt ? new Date(doc.uploadedAt).toISOString() : undefined);
      push({ metric: "electricity.grid_kwh", value: kwh, month, notes: "Utility bill (evidenced)" });
      push({ metric: "electricity.spend", value: amount, month });
      break;
    }
    case "utility.water": {
      const m3 = getNum("m3");
      const amount = getNum("amount");
      const month = fallbackMonth(String(r["period"]?.value ?? ""));
      push({ metric: "water.municipal_m3", value: m3, month, notes: "Utility bill (evidenced)" });
      push({ metric: "water.spend", value: amount, month });
      break;
    }
    case "fuel.invoice": {
      const diesel = getNum("dieselLitres");
      const petrol = getNum("petrolLitres");
      const amount = getNum("amount");
      const date = String(r["date"]?.value ?? "");
      const month = fallbackMonth(date);
      if (diesel) push({ metric: "fuel.diesel_l", value: diesel, month, amount });
      if (petrol) push({ metric: "fuel.petrol_l", value: petrol, month, amount: undefined });
      break;
    }
    case "invoice.supplier": {
      const amount = getNum("amount");
      const date = String(r["date"]?.value ?? "");
      const item = String(r["item"]?.value ?? "").toLowerCase();
      const month = fallbackMonth(date);
      /* equipment/capex invoices feed Cat 2 (capital goods) rather than Cat 1 */
      if (/equipment|machin|motor|compressor|generator|boiler|vehicle|truck|refriger/.test(item)) {
        push({ metric: "spend.equipment", value: amount, month });
      } else {
        push({ metric: "spend.procurement", value: amount, month });
      }
      break;
    }
    case "fuel.biomass-purchase": {
      const t = getNum("tonnes");
      const amount = getNum("amount");
      const month = fallbackMonth(String(r["date"]?.value ?? ""));
      push({ metric: "fuel.firewood_t", value: t, month, amount, notes: "Biomass purchase invoice (biogenic — memo ledger)" });
      break;
    }
    case "register.biomass": {
      for (const row of extraction.rows) {
        push({ metric: "fuel.firewood_t", value: num(row.fields.tonnes), month: monthOf(row.fields), notes: "Biomass register (biogenic — memo ledger)" });
      }
      break;
    }
    case "invoice.freight": {
      for (const row of extraction.rows) {
        const t = num(row.fields.t ?? row.fields.tonnes);
        const km = num(row.fields.km ?? row.fields.distance);
        const tkm = num(row.fields.tkm) ?? (t !== undefined && km !== undefined ? t * km : undefined);
        push({ metric: "freight.inbound_tkm", value: tkm, month: monthOf(row.fields), amount: num(row.fields.amount), notes: row.fields.mode ? `Mode: ${String(row.fields.mode)}` : undefined });
      }
      break;
    }
    case "invoice.distribution": {
      for (const row of extraction.rows) {
        const t = num(row.fields.t ?? row.fields.tonnes);
        const km = num(row.fields.km ?? row.fields.distance);
        const tkm = num(row.fields.tkm) ?? (t !== undefined && km !== undefined ? t * km : undefined);
        push({ metric: "freight.outbound_tkm", value: tkm, month: monthOf(row.fields), amount: num(row.fields.amount), notes: "Outbound distribution (Scope 3 Cat 9)" });
      }
      break;
    }
    case "invoice.processing": {
      for (const row of extraction.rows) {
        const kwh = num(row.fields.kwh);
        const amount = num(row.fields.amount);
        if (kwh) push({ metric: "processing.customer_kwh", value: kwh, month: monthOf(row.fields), notes: "Third-party processing energy (Cat 10)" });
        else push({ metric: "spend.processing", value: amount, month: monthOf(row.fields), notes: "Processing service spend (spend-based, Cat 10)" });
      }
      break;
    }
    case "register.travel": {
      for (const row of extraction.rows) {
        const month = monthOf(row.fields);
        const kmAir = num(row.fields.airKm);
        const kmRoad = num(row.fields.roadKm);
        const nights = num(row.fields.hotelNights);
        push({ metric: "travel.air_km", value: kmAir, month });
        push({ metric: "travel.road_km", value: kmRoad, month });
        push({ metric: "travel.hotel_nights", value: nights, month });
      }
      break;
    }
    case "register.commuting": {
      for (const row of extraction.rows) {
        push({ metric: "commuting.employee_km", value: num(row.fields.passengerKm ?? row.fields.km), month: monthOf(row.fields), notes: "Aggregated, privacy-preserving passenger-km (Cat 7)" });
      }
      break;
    }
    case "register.leased": {
      for (const row of extraction.rows) {
        const month = monthOf(row.fields);
        const which = String(row.fields.asset ?? row.fields.type ?? "leased asset");
        push({ metric: "leased.energy_kwh", value: num(row.fields.kwh), month, notes: `Leased asset: ${which} — not already inside Scope 1/2 (Cat 8)` });
        push({ metric: "leased.fuel_l", value: num(row.fields.litres), month });
      }
      break;
    }
    case "register.franchise": {
      for (const row of extraction.rows) {
        const month = monthOf(row.fields);
        const site = String(row.fields.site ?? "franchise site");
        push({ metric: "franchise.energy_kwh", value: num(row.fields.kwh), month, notes: `Franchise: ${site} (Cat 14)` });
        push({ metric: "franchise.fuel_l", value: num(row.fields.litres), month });
      }
      break;
    }
    case "waste.treatment": {
      for (const row of extraction.rows) {
        const treatment = String(row.fields.treatment ?? "").toLowerCase();
        const month = monthOf(row.fields);
        const mass = num(row.fields.t ?? row.fields.tonnes);
        const m3 = num(row.fields.m3);
        const notes = row.fields.contractor ? `Treatment contractor: ${String(row.fields.contractor)}` : "Treatment-method record (Cat 5)";
        if (/landfill/.test(treatment)) push({ metric: "waste.treated_landfill_t", value: mass, month, notes });
        else if (/compost|aerobic|organics/.test(treatment)) push({ metric: "waste.treated_compost_t", value: mass, month, notes });
        else if (/incinerat|burn/.test(treatment)) push({ metric: "waste.treated_incinerated_t", value: mass, month, notes });
        else if (/recycl|recover/.test(treatment)) push({ metric: "waste.treated_recycled_t", value: mass, month, notes });
        else if (/wastewater|effluent|sewage/.test(treatment)) push({ metric: "waste.treated_wastewater_m3", value: m3, month, notes });
        else if (mass !== undefined) push({ metric: "waste.treated_landfill_t", value: mass, month, notes: `${notes} (treatment method not stated — conservatively logged to landfill; correct the row)` });
      }
      break;
    }
    case "waste.invoice": {
      const amount = getNum("amount");
      const date = String(r["date"]?.value ?? "");
      const month = fallbackMonth(date) ?? undefined;
      for (const row of extraction.rows) {
        const stream = String(row.fields.stream ?? "").toLowerCase();
        const t = num(row.fields.tonnes);
        const isOrganic = /organic/.test(stream);
        const metric = isOrganic ? "waste.organic_t" : /sludge/.test(stream) ? "waste.sludge_t" : /hazard/.test(stream) ? "waste.hazardous_t" : /recycl|paper|plastic|cardboard/.test(stream) ? "waste.recyclable_t" : "waste.general_t";
        push({ metric, value: t, amount: undefined, month });
      }
      push({ metric: "waste.disposal_spend", value: amount, month });
      break;
    }
    case "waste.receipt": {
      for (const row of extraction.rows) {
        const t = num(row.fields.tonnes);
        const value = num(row.fields.value);
        push({ metric: "waste.diverted_t", value: t });
        push({ metric: "waste.revenue", value });
      }
      break;
    }
    case "materials.purchase": {
      for (const row of extraction.rows) {
        const item = String(row.fields.item ?? "").toLowerCase();
        const tonnes = num(row.fields.tonnes ?? row.fields.qty);
        const amount = num(row.fields.amount);
        const month = monthOf(row.fields);
        const isPack = /packag|crate|carton|bottle|preform|wrap|label/.test(item || doc.docType);
        push({
          metric: isPack ? "packaging.input_t" : "material.input_t",
          value: tonnes,
          month,
          amount,
        });
      }
      break;
    }
    case "packaging.purchase": {
      for (const row of extraction.rows) {
        push({ metric: "packaging.input_t", value: num(row.fields.tonnes ?? row.fields.qty), month: monthOf(row.fields), amount: num(row.fields.amount) });
      }
      break;
    }
    case "register.energy": {
      for (const row of extraction.rows) {
        push({ metric: "electricity.grid_kwh", value: num(row.fields.kwh), month: monthOf(row.fields), amount: num(row.fields.spend) });
        push({ metric: "electricity.spend", value: num(row.fields.spend), month: monthOf(row.fields) });
        const genH = num(row.fields.genHours);
        if (genH) push({ metric: "energy.gen_hours", value: genH, month: monthOf(row.fields), notes: "Generator run hours" });
        const lpg = num(row.fields.lpg);
        if (lpg) push({ metric: "fuel.lpg_kg", value: lpg, month: monthOf(row.fields) });
      }
      break;
    }
    case "register.water": {
      for (const row of extraction.rows) {
        push({ metric: "water.borehole_m3", value: num(row.fields.m3), month: monthOf(row.fields) });
        push({ metric: "water.discharge_m3", value: num(row.fields.discharge), month: monthOf(row.fields) });
      }
      break;
    }
    case "register.fuel": {
      for (const row of extraction.rows) {
        push({ metric: "fuel.diesel_l", value: num(row.fields.litres), month: monthOf(row.fields), notes: row.fields.equipment ? `Equipment: ${String(row.fields.equipment)}` : undefined });
        const km = num(row.fields.km);
        if (km) push({ metric: "transport.distance_km", value: km, month: monthOf(row.fields) });
      }
      break;
    }
    case "production.report": {
      for (const row of extraction.rows) {
        push({ metric: "production.output_t", value: num(row.fields.outputT), month: monthOf(row.fields) });
        push({ metric: "production.reject_t", value: num(row.fields.rejectT), month: monthOf(row.fields) });
      }
      break;
    }
    case "register.equipment": {
      // Equipment registers feed the opportunity engine directly from the
      // document's extraction rows (power ratings, ages) — no operational
      // records needed, avoiding fake timelines.
      break;
    }
    case "evidence.licence":
    case "evidence.policy":
    case "evidence.certificate":
    case "finance.energy":
      // evidence only — no operational records
      break;
    default: {
      // Generic rows passthrough for other registers
      if (extraction.rows.length && extraction.rows[0].fields.value !== undefined) {
        for (const row of extraction.rows) {
          push({ metric: "other.value", value: num(row.fields.value), month: monthOf(row.fields) });
        }
      }
      break;
    }
  }

  return { records: records.filter((x) => x.value !== undefined && isFinite(x.value)), skipped };
}
