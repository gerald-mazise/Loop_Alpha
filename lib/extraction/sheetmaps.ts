/* ============================================================================
 * Loop Alpha — Sheet register mapping & textual register parsing
 * ========================================================================== */
import type { DocType, ExtractedRow } from "@/lib/domain";
import type { MapContext } from "./fieldmaps";
import { normaliseMonth, parseNum } from "./helpers";

interface SheetMap {
  rows: ExtractedRow[];
  confidence: number;
  months: string[];
  headerFields?: Record<string, import("@/lib/domain").ExtractedField>;
}

function pickCell(row: Record<string, unknown>, patterns: string[]): unknown {
  const keys = Object.keys(row);
  for (const p of patterns) {
    const direct = keys.find((k) => k.toLowerCase().trim() === p.toLowerCase());
    if (direct !== undefined) return row[direct];
  }
  for (const p of patterns) {
    const k = keys.find((kk) => kk.toLowerCase().includes(p.toLowerCase()));
    if (k !== undefined) return row[k];
  }
  return undefined;
}

export function mapSheetDoc(ctx: MapContext, warnings: string[]): SheetMap | null {
  const { docType, parsed, periodYear } = ctx;
  if (!parsed.rows.length) return null;
  const rows: ExtractedRow[] = [];
  let confidence = 0.78;

  const rowFor = (month: string | undefined, fields: Record<string, string | number | undefined>): ExtractedRow => {
    const fieldsOut: Record<string, string | number | undefined> = month ? { month, ...fields } : fields;
    return { fields: fieldsOut };
  };

  switch (docType) {
    case "register.energy": {
      for (const r of parsed.rows) {
        const month = normaliseMonth(pickCell(r, ["Month", "Period"]), periodYear);
        const kwh = parseNum(pickCell(r, ["Grid kWh", "kWh", "Units", "Grid electricity kWh"]) as string | number | undefined) ?? parseNum(String(pickCell(r, ["Electricity kWh"]) ?? ""));
        const genHours = parseNum(pickCell(r, ["Generator hours", "Genset hours", "Runtime h"]) as string | number | undefined);
        const lpg = parseNum(pickCell(r, ["LPG kg", "LPG"]) as string | number | undefined);
        const spend = parseNum(pickCell(r, ["Amount", "Spend", "Cost"]) as string | number | undefined);
        if (!month && kwh === undefined) continue;
        rows.push(rowFor(month, { kwh, genHours, lpg, spend }));
      }
      break;
    }
    case "register.water": {
      for (const r of parsed.rows) {
        const month = normaliseMonth(pickCell(r, ["Month", "Period"]), periodYear);
        const m3 = parseNum(pickCell(r, ["m3", "m³", "Abstraction m3", "Abstracted m3", "Water m3"]) as string | number | undefined);
        const pumpHours = parseNum(pickCell(r, ["Pump hours", "Hours"]) as string | number | undefined);
        const discharge = parseNum(pickCell(r, ["Discharge m3", "Effluent m3", "Discharged m3"]) as string | number | undefined);
        if (!month && m3 === undefined) continue;
        rows.push(rowFor(month, { m3, pumpHours, discharge }));
      }
      break;
    }
    case "register.fuel": {
      for (const r of parsed.rows) {
        const date = pickCell(r, ["Date"]) ? String(pickCell(r, ["Date"])) : undefined;
        const month = normaliseMonth(pickCell(r, ["Month"]), periodYear) ?? (date ? normaliseMonth(date.slice(0, 7)) : undefined);
        const equipment = pickCell(r, ["Equipment", "Vehicle", "Asset", "Vehicle ID"]) ? String(pickCell(r, ["Equipment", "Vehicle", "Asset", "Vehicle ID"])) : undefined;
        const litres = parseNum(pickCell(r, ["Litres", "Fuel litres", "Quantity l"]) as string | number | undefined);
        const hours = parseNum(pickCell(r, ["Hours", "Hours run", "Runtime"]) as string | number | undefined);
        const km = parseNum(pickCell(r, ["Distance km", "km", "Kilometres"]) as string | number | undefined);
        if (litres === undefined && hours === undefined && km === undefined) continue;
        rows.push(rowFor(month, { date, equipment, litres, hours, km }));
      }
      break;
    }
    case "production.report": {
      for (const r of parsed.rows) {
        const rawMonth = pickCell(r, ["Month"]);
        const month = normaliseMonth(typeof rawMonth === "string" ? rawMonth : String(rawMonth ?? ""), periodYear);
        const outputT = parseNum(pickCell(r, ["Output t", "Output tonnes", "Output (t)", "Finished t", "Sold t", "Output"]) as string | number | undefined);
        const rejectT = parseNum(pickCell(r, ["Reject t", "Rejects t", "Scrap t", "Losses t", "Cull t", "Reject"]) as string | number | undefined);
        const byProductT = parseNum(pickCell(r, ["By-product t", "Byproduct t", "Pulp t"]) as string | number | undefined);
        if (!month && outputT === undefined) continue;
        rows.push(rowFor(month, { outputT, rejectT, byProductT }));
      }
      break;
    }
    case "materials.purchase":
    case "packaging.purchase": {
      for (const r of parsed.rows) {
        const month = normaliseMonth(pickCell(r, ["Month", "Period"]), periodYear);
        const item = pickCell(r, ["Item", "Material", "Description", "Product"]) ? String(pickCell(r, ["Item", "Material", "Description", "Product"])) : undefined;
        const tonnes = parseNum(pickCell(r, ["Tonnes", "t", "Qty t", "Quantity (t)", "Quantity", "Weight t"]) as string | number | undefined);
        const amount = parseNum(pickCell(r, ["Amount", "Value", "Cost", "Total"]) as string | number | undefined);
        const supplier = pickCell(r, ["Supplier"]) ? String(pickCell(r, ["Supplier"])) : undefined;
        if (tonnes === undefined && amount === undefined) continue;
        rows.push(rowFor(month, { item, tonnes, amount, supplier }));
      }
      break;
    }
    case "waste.register": {
      for (const r of parsed.rows) {
        const month = normaliseMonth(pickCell(r, ["Month", "Period"]), periodYear);
        const organic = parseNum(pickCell(r, ["Organic t", "Organic", "Organic waste t"]) as string | number | undefined);
        const recyclable = parseNum(pickCell(r, ["Recyclable t", "Recyclable", "Recycling t"]) as string | number | undefined);
        const general = parseNum(pickCell(r, ["General t", "General", "General waste t"]) as string | number | undefined);
        const hazardous = parseNum(pickCell(r, ["Hazardous t", "Hazardous"]) as string | number | undefined);
        const sludge = parseNum(pickCell(r, ["Sludge t", "Sludge"]) as string | number | undefined);
        if (!month) continue;
        rows.push(rowFor(month, { organic, recyclable, general, hazardous, sludge }));
      }
      break;
    }
    case "register.equipment": {
      for (const r of parsed.rows) {
        const nameCell = pickCell(r, ["Equipment", "Asset", "Machine", "Vehicle"]);
        const name = nameCell ? String(nameCell) : undefined;
        const makeCell = pickCell(r, ["Make", "Model"]);
        const make = makeCell ? String(makeCell) : undefined;
        const kw = parseNum(String(pickCell(r, ["Power kW", "Rating kW", "kW", "Power"]) ?? ""));
        const hours = parseNum(String(pickCell(r, ["Hours/year", "Hours", "Runtime"]) ?? ""));
        const price = parseNum(String(pickCell(r, ["Purchase price", "Price", "Cost"]) ?? ""));
        const date = normaliseDateCell(pickCell(r, ["Purchase date"]));
        if (!name) continue;
        rows.push(rowFor(undefined, { name, make, kw, hours, price, date }));
      }
      break;
    }
    case "finance.energy": {
      for (const r of parsed.rows) {
        const month = normaliseMonth(pickCell(r, ["Month"]), periodYear);
        rows.push(rowFor(month, r as Record<string, string | number | undefined>));
      }
      break;
    }
    default:
      return null;
  }

  const withMonths = rows.filter((r) => "month" in r.fields && r.fields.month);
  if (!rows.length) {
    confidence = 0.4;
    warnings.push("Register found but no usable rows were detected.");
  } else if (withMonths.length === rows.length) {
    confidence = withMonths.length >= 3 ? 0.92 : 0.8;
  }
  return { rows, confidence, months: withMonths.map((r) => String(r.fields.month)) };
}

function normaliseDateCell(v: unknown): string | undefined {
  if (!v) return undefined;
  const s = String(v);
  const m = s.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return `${m[1]}-${String(Number(m[2])).padStart(2, "0")}-${String(Number(m[3])).padStart(2, "0")}`;
  return undefined;
}

/** Textual monthly register fallback for CSVs exported as label: value lines. */
export function parseTextualRegister(ctx: MapContext): ExtractedRow[] {
  const rows: ExtractedRow[] = [];
  const lines = ctx.parsed.text.split(/\r?\n/).filter((l) => l.trim());
  let current: ExtractedRow | null = null;
  for (const line of lines) {
    const monthCandidate = line.match(/([A-Za-z]{3,9}[\s-]?(?:20\d{2})?)/)?.[1];
    const month = monthCandidate ? normaliseMonth(monthCandidate, ctx.periodYear) : undefined;
    if (month && /-\d{2}$/.test(month)) {
      current = { fields: { month } };
      rows.push(current);
    }
    if (current) {
      const parts = line.split(/[:;\t]/).map((p) => p.trim());
      for (const seg of parts.slice(1)) {
        const num = parseNum(seg.match(/[\d.,]+/)?.[0]);
        if (num !== undefined && current.fields.value === undefined) current.fields.value = num;
      }
    }
  }
  return rows;
}
