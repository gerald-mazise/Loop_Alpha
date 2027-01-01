/* ============================================================================
 * Loop Alpha — Field mappers
 * Convert parsed file content (text lines and/or structured rows) into
 * RawExtraction objects: doc-type specific field + row extraction with
 * unit normalisation, confidence and quality flags. Deterministic — no
 * invented data; everything comes from the actual parsed content.
 * ========================================================================== */
import type { DocType, ExtractedField, ExtractedRow, RawExtraction } from "@/lib/domain";
import { findLabelLine, parseNum, normaliseMonth } from "./helpers";
import { mapSheetDoc, parseTextualRegister } from "./sheetmaps";

export interface MapContext {
  docType: DocType;
  parsed: { text: string; rows: Record<string, unknown>[]; method: string; pages: number; charCount?: number };
  periodYear: number;
  fileName: string;
}

function f(value: string | number | undefined, unit?: string, confidence = 0.86, note?: string): ExtractedField {
  if (value === undefined || value === null || value === "") return { confidence: 0, flag: "missing" };
  const out: ExtractedField = { value, unit, confidence };
  if (note) out.note = note;
  return out;
}

/* ===================================================================== */

export function mapExtraction(ctx: MapContext): RawExtraction {
  const { docType, parsed, periodYear } = ctx;
  const warnings: string[] = [];
  const fields: Record<string, ExtractedField> = {};
  let rows: ExtractedRow[] = [];
  let confidence = 0.85;
  let period: { start: string; end: string } | undefined;

  /* Shared spreadsheets splitter: group rows by detected month column. */
  const sheetRows = parsed.rows;

  switch (docType) {
    /* --------------------------- Electricity bill --------------------------- */
    case "utility.electricity": {
      const kwhLine = findLabelLine(parsed.text, ["Units consumed", "Total units", "kWh consumed", "Units used"]);
      const kWh = kwhLine ? parseNum(kwhLine.replace(/.*?[:：]\s*/, "").trim()) : undefined;
      const amountLine = findLabelLine(parsed.text, ["Amount due", "Total amount", "TOTAL DUE", "Invoice total", "Amount payable"]);
      const amount = amountLine ? parseNum(amountLine.replace(/.*?[:：\s]*/, "").trim()) : undefined;
      const invLine = findLabelLine(parsed.text, ["Invoice number", "Statement no", "Account number"]);
      const invNo = invLine?.match(/(?:Invoice number|Statement no|Account number)[^:：]*[:：]?\s*([A-Z]{0,6}[-\d\/]{4,})/i)?.[1]?.trim();
      const periodLine = findLabelLine(parsed.text, ["Billing period", "Statement period", "Period"]);
      const periodTxt = periodLine?.replace(/.*?[:：]\s*/, "").trim();
      if (periodTxt) {
        const mMatch = periodTxt.match(/([A-Za-z]{3,9})\s+(\d{4})/);
        if (mMatch) {
          const mm = normaliseMonth(`${mMatch[1]} ${mMatch[2]}`, periodYear);
          if (mm) period = { start: `${mm}-01`, end: `${mm}-28` };
        }
      }
      const supplierLine =
        parsed.text.split(/\r?\n/).find((l) => /(Electricity|Power|Supply Authority|Utility|ZESA|KPLC|ZETDC)/i.test(l)) ??
        parsed.text.split(/\r?\n/)[0];
      fields.supplier = f(supplierLine?.slice(0, 64).trim(), undefined, 0.7);
      fields.invoiceNo = f(invNo, undefined, 0.82);
      fields.period = f(periodTxt, undefined, 0.88);
      fields.kwh = f(kWh, "kWh", kWh !== undefined ? 0.94 : 0.6, kWh !== undefined ? undefined : "Units line not found — verify manually");
      fields.amount = f(amount, "currency", amount !== undefined ? 0.94 : 0.6, amount !== undefined ? undefined : "Amount line not found — verify manually");
      if (kWh === undefined || amount === undefined) warnings.push("Key figures missing — fill them manually before approval.");
      if (periodTxt && !period) warnings.push("Billing period could not be normalised.");
      rows = [];
      break;
    }

    /* --------------------------- Water bill --------------------------- */
    case "utility.water": {
      const m3Line = findLabelLine(parsed.text, ["Consumption", "Volume consumed", "m3 consumed", "Units consumed"]);
      const m3 = m3Line ? parseNum(m3Line.replace(/.*?[:：]\s*/, "").trim()) : undefined;
      const amountLine = findLabelLine(parsed.text, ["Amount due", "Total amount", "Invoice total", "TOTAL"]);
      const amount = amountLine ? parseNum(amountLine.replace(/.*?[:：\s]*/, "").trim()) : undefined;
      const supplierLine = parsed.text.split(/\r?\n/).find((l) => /(Water|Sanitation|Utility|Council)/i.test(l)) ?? parsed.text.split(/\r?\n/)[0];
      const periodLine = findLabelLine(parsed.text, ["Billing period", "Period", "Meter reading"]);
      const periodTxt = periodLine?.replace(/.*?[:：]\s*/, "").trim();
      const mm = periodTxt ? normaliseMonth(periodTxt, periodYear) : undefined;
      if (mm) period = { start: `${mm}-01`, end: `${mm}-28` };
      fields.supplier = f(supplierLine?.slice(0, 64).trim(), undefined, 0.7);
      fields.m3 = f(m3, "m³", m3 !== undefined ? 0.92 : 0.55);
      fields.amount = f(amount, "currency", amount !== undefined ? 0.92 : 0.55);
      fields.period = f(periodTxt, undefined, 0.8);
      if (m3 === undefined) warnings.push("Water consumption not found — enter it manually.");
      break;
    }

    /* --------------------------- Fuel invoice --------------------------- */
    case "fuel.invoice": {
      const supplierLine = parsed.text.split(/\r?\n/)[0]?.slice(0, 60).trim();
      const invNo = undefined;
      const lines = parsed.text.split(/\r?\n/);
      const totals = [] as Array<{ line: string; fuel: string; litres: number; amount: number }>;
      const fuelRx = /(diesel|petrol|gasol(ine)?|unleaded|lpg|propene|50 ppm|lubricants?)/i;
      for (const line of lines) {
        if (fuelRx.test(line)) {
          const litres = parseNum(line.match(/([\d,\.]+)\s*(?:l\b|litre)/i)?.[1]);
          const amt = parseNum(line.match(/(?:USD|US\$|KES|ZAR|INR|EUR|R|KSh|\$)\s*([\d,\.]+)/i)?.[1]);
          const fuel = (line.match(fuelRx)?.[1] ?? "fuel").toLowerCase();
          if (litres !== undefined || amt !== undefined) totals.push({ line, fuel, litres: litres ?? 0, amount: amt ?? 0 });
        }
      }
      const diesel = totals.filter((t) => t.fuel.includes("diesel")).reduce((s, t) => s + (t.litres ? t.litres : 0), 0);
      const petrol = totals.filter((t) => t.fuel.includes("petrol") || t.fuel.includes("gasol") || t.fuel.includes("unleaded")).reduce((s, t) => s + t.litres, 0);
      const amountTotal = totals.reduce((s, t) => s + t.amount, 0);
      const dateLine = parsed.text.match(/(\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4})/)?.[1];
      const invoiceNo = parsed.text.match(/(?:Invoice|Receipt|Ref(?:erence)?)[^\S\r\n]*(?:no\.?|no|#|:)?[^\S\r\n]*([A-Z]{1,8}[-\d]{4,})/i)?.[1];
      fields.supplier = f(supplierLine, undefined, 0.7);
      fields.invoiceNo = f(invoiceNo, undefined, 0.75);
      fields.date = f(dateLine, undefined, 0.8);
      fields.dieselLitres = f(diesel || undefined, "L", totals.length ? 0.9 : 0.5);
      fields.petrolLitres = f(petrol || undefined, "L", totals.length ? 0.9 : 0.5);
      fields.amount = f(amountTotal || undefined, "currency", 0.85);
      if (!totals.length) {
        warnings.push("No fuel line items recognised — enter quantities manually.");
        confidence = 0.5;
      }
      rows = totals.map((t) => ({ fields: { fuel: t.fuel, litres: t.litres || undefined, amount: t.amount || undefined } }));
      break;
    }

    /* --------------------------- Supplier invoice --------------------------- */
    case "invoice.supplier": {
      const lines = parsed.text.split(/\r?\n/);
      const invNo = parsed.text.match(/(?:Invoice|Receipt|Ref(?:erence)?)[^\S\r\n]*(?:no\.?|#|:)?[^\S\r\n]*([A-Z]{1,8}[-\d]{4,})/i)?.[1];
      const date = parsed.text.match(/(\d{4}-\d{2}-\d{2}|\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}|\d{2}\/\d{2}\/\d{4})/)?.[1];
      const amountLine = findLabelLine(parsed.text, ["Total", "Amount", "TOTAL DUE"]);
      const amount = amountLine ? parseNum(amountLine.replace(/.*?[:：\s]*/, "").trim()) : undefined;
      const currencyM = parsed.text.match(/(USD|US\$|KES|ZAR|INR|EUR|KSh)/i)?.[1];
      fields.supplier = f(lines.find((l) => /(Ltd|Pvt|Ltd|Company|Group|Suppliers?|Merchants|Co-op)/i.test(l))?.slice(0, 64).trim() ?? lines[0]?.slice(0, 64).trim(), undefined, 0.6);
      fields.invoiceNo = f(invNo, undefined, 0.8);
      fields.date = f(date, undefined, 0.78);
      fields.amount = f(amount, "currency", amount !== undefined ? 0.9 : 0.5);
      fields.currency = f(currencyM, undefined, 0.7);
      break;
    }

    /* --------------------------- Waste invoice --------------------------- */
    case "waste.invoice": {
      const lines = parsed.text.split(/\r?\n/);
      const invNo = parsed.text.match(/(?:Invoice|Ref(?:erence)?)[^\S\r\n]*(?:no\.?|#|:)?[^\S\r\n]*([A-Z]{1,8}[-\d]{4,})/i)?.[1];
      const amountLine = findLabelLine(parsed.text, ["Total", "Amount due", "Invoice total"]);
      const amount = amountLine ? parseNum(amountLine.replace(/.*?[:：\s]*/, "").trim()) : undefined;
      const streamRows: ExtractedRow[] = [];
      const streamRx = /(organic|general|municipal|recycl|paper|plastic|cardboard|sludge|hazardous|tyres?|scrap|median)/i;
      for (const line of lines) {
        if (streamRx.test(line)) {
          const t = parseNum(line.match(/([\d,\.]+)\s*(?:t\b|tonnes?|tons?)/i)?.[1]);
          const streamName = (line.match(streamRx)?.[1] ?? "waste").toLowerCase();
          if (t !== undefined) streamRows.push({ fields: { stream: streamName, tonnes: t } });
        }
      }
      fields.supplier = f(lines.find((l) => /(Waste|Refuse|Sanitation|Recycl)/i.test(l))?.slice(0, 64).trim(), undefined, 0.6);
      fields.invoiceNo = f(invNo, undefined, 0.8);
      fields.amount = f(amount, "currency", amount !== undefined ? 0.9 : 0.5);
      rows = streamRows;
      if (!streamRows.length) warnings.push("No waste stream line items detected — enter tonnages manually.");
      break;
    }

    /* --------------------------- Recycling receipt --------------------------- */
    case "waste.receipt": {
      const lines = parsed.text.split(/\r?\n/);
      const materialRows: ExtractedRow[] = [];
      const matRx = /(compost|organic|feed|maggot|paper|cardboard|plastic|pet|glass|metals?|scrap|pallets?|crates?)/i;
      for (const line of lines) {
        if (matRx.test(line)) {
          const t = parseNum(line.match(/([\d,\.]+)\s*(?:t\b|tonnes?|kg)/i)?.[1]);
          const price = parseNum(line.match(/(?:USD|US\$|KES|ZAR|R|KSh|\$)\s*([\d,\.]+)/i)?.[1]);
          if (t !== undefined || price !== undefined) {
            materialRows.push({ fields: { material: (line.match(matRx)?.[1] ?? "material").toLowerCase(), tonnes: t, value: price } });
          }
        }
      }
      fields.buyer = f(lines.find((l) => /(Recycl|Compost|Farm|Feed|Off-take|Buyer|Co-op)/i.test(l))?.slice(0, 64).trim(), undefined, 0.6);
      fields.date = f(parsed.text.match(/(\d{4}-\d{2}-\d{2}|\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4})/)?.[1], undefined, 0.78);
      rows = materialRows;
      if (!materialRows.length) warnings.push("No material quantities recognised — enter them manually.");
      break;
    }

    /* --------------------------- Materials invoice (PDF) --------------------------- */
    case "materials.purchase":
    case "packaging.purchase": {
      const lines = parsed.text.split(/\r?\n/);
      const invNo = parsed.text.match(/(?:Invoice|Ref(?:erence)?)[^\S\r\n]*(?:no\.?|#|:)?[^\S\r\n]*([A-Z]{1,8}[-\d]{2,})/i)?.[1];
      const date = parsed.text.match(/(\d{4}-\d{2}-\d{2}|\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4})/)?.[1];
      const lineItems: ExtractedRow[] = [];
      for (const line of lines) {
        const qty = parseNum(line.match(/([\d,\.]+)\s*(?:t\b|tonnes?|bags?|units?|pcs|kg)/i)?.[1]);
        const unit = line.match(/(?:t\b|tonnes?|bags?|units?|pcs|kg)/i)?.[0]?.toLowerCase();
        const price = parseNum(line.match(/(?:USD|US\$|KES|ZAR|KSh|\$)\s*([\d,\.]+)/i)?.[1]);
        if (qty !== undefined && (price !== undefined || unit)) {
          const item = line.split(/[\s]{2,}|:/)[0]?.replace(/^[-•\d\.]+\s*/, "").trim().slice(0, 60);
          lineItems.push({ fields: { item, qty, unit: unit ?? "", amount: price } });
        }
      }
      fields.supplier = f(lines.find((l) => /(Merchants|Suppliers|Co-op|Ltd|Pvt|Packaging|Foods)/i.test(l))?.slice(0, 64).trim(), undefined, 0.6);
      fields.invoiceNo = f(invNo, undefined, 0.8);
      fields.date = f(date, undefined, 0.78);
      rows = lineItems;
      if (!lineItems.length) warnings.push("No line items with quantities were recognised — enter them manually.");
      break;
    }

    /* --------------------------- Evidence (licence/policy/cert) --------------------------- */
    case "evidence.licence":
    case "evidence.policy":
    case "evidence.certificate": {
      const lines = parsed.text.split(/\r?\n/).filter((l) => l.trim());
      fields.title = f(lines[0]?.slice(0, 80).trim(), undefined, 0.6);
      const validTo = parsed.text.match(/(?:valid(?:ity)?|expir\w*|until)[^\w]*(?:to)?[:\s]*([0-9]{4}-[0-9]{2}-[0-9]{2}|[0-9]{1,2}\s+[A-Za-z]{3,9}\s+[0-9]{4})/i)?.[1];
      const issuer = lines.find((l) => /(Agency|Authority|Council|Board|Ministry|Certification|Management|Association|Body)/i.test(l));
      fields.issuer = f(issuer?.slice(0, 80).trim(), undefined, 0.55);
      fields.validTo = f(validTo, undefined, 0.7);
      break;
    }
  }

  /* ==================== register / sheet-driven types ==================== */
  if (sheetRows.length) {
    const mapped = mapSheetDoc(ctx, warnings);
    if (mapped) {
      rows = mapped.rows;
      confidence = mapped.confidence;
      if (mapped.months.length) {
        period = { start: `${mapped.months[0]}-01`, end: `${mapped.months[mapped.months.length - 1]}-28` };
      }
      Object.assign(fields, mapped.headerFields ?? {});
    }
  }

  /* text-only register fallback: parse simple labelled lines if no sheet rows */
  if (!sheetRows.length && rows.length === 0 && (docType.startsWith("register.") || docType === "production.report")) {
    const textRows = parseTextualRegister(ctx);
    if (textRows.length) rows = textRows;
    else {
      warnings.push("No table rows could be parsed from this file. Enter the data manually.");
      confidence = 0.35;
    }
  }

  if (parsed.method === "image-unsupported") {
    confidence = 0;
    warnings.push("Photographs and scans are not OCR-processed in this prototype. Please type the key figures manually.");
  }

  return {
    docType,
    method: parsed.method === "image-unsupported" ? "manual-entry-required" : parsed.method,
    pages: parsed.pages,
    confidence,
    fields,
    rows,
    period,
    warnings,
    charCount: parsed.charCount,
  };
}
