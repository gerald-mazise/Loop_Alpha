"use client";

import { useMemo, useRef, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  CloudUpload,
  Download,
  FileText,
  FileWarning,
  Inbox,
  Loader2,
  Lock,
  PackageCheck,
  RefreshCcw,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { PageTitle, Badge, Button, GlassCard, Progress, Stat, EmptyState, cn } from "@/components/ui/primitives";
import { Drawer } from "@/components/ui/overlay";
import { Input } from "@/components/ui/forms";
import { useStore, uid, useCompanyDocs } from "@/lib/store";
import { INDUSTRIES, STAGE_LABELS } from "@/lib/industries";
import type { CompanyDoc, DocType, ExtractedField, ExtractedRow } from "@/lib/domain";
import { processDocumentPipeline } from "@/lib/extraction/engine";
import { buildRecordsFromExtraction } from "@/lib/extraction/toRecords";
import { downloadStoredFile } from "@/lib/db";

const PIPE_STAGES = [
  "Document received",
  "Format detection",
  "Text & table extraction",
  "Field recognition",
  "Unit normalisation",
  "Data validation",
  "Duplicate detection",
  "Cross-document match",
  "Awaiting human review",
];

const MIME_BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  xls: "application/vnd.ms-excel",
  csv: "text/csv",
  txt: "text/plain",
  md: "text/plain",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

function humanize(key: string): string {
  const map: Record<string, string> = {
    supplier: "Supplier",
    invoiceNo: "Invoice No.",
    accountNo: "Account No.",
    meterNo: "Meter No.",
    period: "Billing period",
    periodTxt: "Billing period",
    kwh: "Units consumed (kWh)",
    amount: "Amount",
    m3: "Consumption (m³)",
    date: "Date",
    dieselLitres: "Diesel litres",
    petrolLitres: "Petrol litres",
    currency: "Currency",
    title: "Title",
    issuer: "Issuer",
    validTo: "Valid to",
    buyer: "Buyer / recycler",
  };
  if (map[key]) return map[key];
  return key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
}

/* Filename → docType inference for general inbox uploads */
function inferDocType(fileName: string): { docType: DocType; requirementHint: string } {
  const n = fileName.toLowerCase();
  if (/electric|zesa|kplc|power|kwh/.test(n)) return { docType: "utility.electricity", requirementHint: "Electricity" };
  if (/water|effluent/.test(n)) return { docType: "utility.water", requirementHint: "Water" };
  if (/borehole|abstract/.test(n)) return { docType: "register.water", requirementHint: "Borehole" };
  if (/generator|genset/.test(n)) return { docType: "register.fuel", requirementHint: "Generator log" };
  if (/fuel|diesel|petrol|lpg|gasoil/.test(n)) return /log|reading/.test(n) ? { docType: "register.fuel", requirementHint: "Fuel log" } : { docType: "fuel.invoice", requirementHint: "Fuel" };
  if (/production|output|process/.test(n)) return { docType: "production.report", requirementHint: "Production" };
  if (/packag|crate|carton|label/.test(n)) return { docType: "packaging.purchase", requirementHint: "Packaging" };
  if (/material|purchase.*materials|raw.*mat/.test(n)) return { docType: "materials.purchase", requirementHint: "Materials" };
  if (/receipt|off.?take|divert/.test(n)) return { docType: "waste.receipt", requirementHint: "Off-take" };
  if (/waste|refuse|rubbish/.test(n)) return /register/.test(n) ? { docType: "waste.register", requirementHint: "Waste register" } : { docType: "waste.invoice", requirementHint: "Waste" };
  if (/energy|meter/.test(n)) return { docType: "register.energy", requirementHint: "Energy register" };
  if (/equipment|fleet|plant|asset/.test(n)) return { docType: "register.equipment", requirementHint: "Equipment" };
  if (/licence|license|permit|eia/.test(n)) return { docType: "evidence.licence", requirementHint: "Licence" };
  if (/certificat|globalgap|iso/.test(n)) return { docType: "evidence.certificate", requirementHint: "Certificate" };
  if (/polic/.test(n)) return { docType: "evidence.policy", requirementHint: "Policy" };
  if (/invoice|bill|statement/.test(n)) return { docType: "invoice.supplier", requirementHint: "Supplier invoice" };
  return { docType: "other", requirementHint: "" };
}

export default function DataPage() {
  const router = useRouter();
  const company = useStore((s) => s.companies.find((c) => c.id === s.currentCompanyId) ?? null);
  const docs = useCompanyDocs();
  const hydrated = useStore((s) => s.hydrated);
  const addDoc = useStore((s) => s.addDoc);
  const updateDoc = useStore((s) => s.updateDoc);
  const removeDoc = useStore((s) => s.removeDoc);
  const approveDocRecords = useStore((s) => s.approveDocRecords);
  const toast = useStore((s) => s.toast);
  const recordsCount = useStore((s) => s.records.filter((r) => r.companyId === s.currentCompanyId && r.status === "approved").length);

  const [drawDocId, setDrawDocId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [packBusy, setPackBusy] = useState(false);
  const [replacementFor, setReplacementFor] = useState<{docId: string; requirementId: string; requirementName: string; docType: DocType} | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const generalRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (hydrated && !company) router.replace("/onboarding?mode=workspace");
  }, [hydrated, company, router]);

  const requirements = useMemo(() => (company ? INDUSTRIES[company.industryId].requirements : []), [company]);

  const grouped = useMemo(() => {
    const byStage: Record<number, typeof requirements> = {};
    for (const r of requirements) (byStage[r.stage] ??= []).push(r);
    return byStage;
  }, [requirements]);

  const docsByRequirement = useMemo(() => {
    const map: Record<string, CompanyDoc[]> = {};
    for (const d of docs) (map[d.requirementId] ??= []).push(d);
    return map;
  }, [docs]);

  const drawnDoc = docs.find((d) => d.id === drawDocId) ?? null;
  const needsReview = docs.filter((d) => d.status === "extracted" || d.status === "manual-entry" || d.status === "error").length;
  const approvedDocs = docs.filter((d) => d.status === "approved").length;
  const inInbox = docs.filter((d) => d.status === "inbox" || d.status === "processing").length;
  const fulfilled = requirements.filter((r) => (docsByRequirement[r.id] ?? []).some((d) => d.status === "approved")).length;
  const requiredList = requirements.filter((r) => r.mandatory === "required");
  const requiredDone = requiredList.filter((r) => (docsByRequirement[r.id] ?? []).some((d) => d.status === "approved")).length;
  const readiness = requiredList.length ? requiredDone / requiredList.length : 1;

  /* --------------------------- upload --------------------------- */
  const uploadFiles = async (
    files: FileList | File[],
    slot: { requirementId: string; requirementName: string; docType: DocType } | "infer"
  ) => {
    if (!company) return;
    for (const file of Array.from(files)) {
      const inferred = slot === "infer" ? inferDocType(file.name) : { docType: slot.docType, requirementHint: "" };
      const matchedReq =
        slot !== "infer"
          ? requirements.find((r) => r.id === slot.requirementId)
          : requirements.find((r) => r.docType === inferred.docType);
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
      const doc: CompanyDoc = {
        id: uid(),
        companyId: company.id,
        requirementId: matchedReq?.id ?? "inbox",
        requirementName: matchedReq?.name ?? (inferred.requirementHint ? `General inbox — ${inferred.requirementHint}` : "General inbox"),
        docType: slot !== "infer" ? slot.docType : inferred.docType,
        fileName: file.name,
        mimeType: MIME_BY_EXT[ext] ?? file.type ?? "application/octet-stream",
        sizeBytes: file.size,
        fileId: undefined,
        uploadedAt: Date.now(),
        status: "inbox",
        pipelineStage: 0,
      };
      await addDoc(doc, file);
      updateDoc(doc.id, { fileId: doc.id }); // blob stored under the doc's own id
      void processDocumentPipeline(doc.id, file);
    }
  };

  const downloadPack = async () => {
    if (!company) return;
    setPackBusy(true);
    try {
      const res = await fetch("/api/pack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ industryId: company.industryId, companyName: company.name }),
      });
      if (!res.ok) throw new Error("Pack failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `LoopAlpha-document-pack-${company.industryId}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast({ title: "Sample pack downloaded", body: "Unzip and upload these files to test the document-driven flow.", tone: "info" });
    } catch {
      toast({ title: "Could not generate pack", tone: "error" });
    } finally {
      setPackBusy(false);
    }
  };

  if (!hydrated || !company) return null;

  return (
    <div>
      <PageTitle
        title="Data & Evidence"
        subtitle={`Upload the documents that ${company.name} already produces — bills, invoices, registers and permits. Loop Alpha extracts the figures, you review and approve, and every dashboard builds only from approved data.`}
        actions={
          <>
            <Button variant="glass" size="sm" onClick={downloadPack} disabled={packBusy} className="no-print">
              {packBusy ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} Sample document pack
            </Button>
            <Button variant="glass" size="sm" onClick={() => generalRef.current?.click()} className="no-print">
              <Inbox size={14} /> Upload any document
            </Button>
          </>
        }
      />

      <input
        ref={generalRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) void uploadFiles(e.target.files, "infer");
          e.currentTarget.value = "";
        }}
      />
      <input
        ref={fileRef}
        type="file"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.[0] && replacementFor) {
            void uploadFiles(e.target.files, replacementFor);
          }
          e.currentTarget.value = "";
          setReplacementFor(null);
        }}
      />

      {/* Summary strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <Stat icon={<ShieldCheck size={15} />} label="Required documents" value={`${requiredDone}/${requiredList.length}`} foot="core license-to-operate set" tone={readiness >= 1 ? "lime" : "turq"} />
        <Stat icon={<ClipboardList size={15} />} label="Checklist progress" value={`${fulfilled}/${requirements.length}`} foot="all document types" />
        <Stat icon={needsReview ? <FileWarning size={15} /> : <PackageCheck size={15} />} label={needsReview ? "Awaiting your review" : "Documents approved"} value={needsReview ? String(needsReview) : `${approvedDocs}`} foot={needsReview ? "act on the amber items" : "evidence base"} tone={needsReview ? "amber" : "lime"} />
        <Stat icon={<CheckCircle2 size={15} />} label="Approved data records" value={String(recordsCount)} foot={inInbox ? `${inInbox} in pipeline` : "driving every chart"} tone="teal" />
      </div>

      {/* General inbox dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (e.dataTransfer.files?.length) void uploadFiles(e.dataTransfer.files, "infer");
        }}
        className={cn(
          "glass rounded-2xl border-2 border-dashed p-6 text-center mb-8 transition-all cursor-pointer",
          dragOver ? "dropzone-live" : "border-[#064E50]/15"
        )}
        onClick={() => generalRef.current?.click()}
      >
        <div className={cn("mx-auto h-11 w-11 rounded-2xl glossy-dot flex items-center justify-center text-[#064E50] mb-2", dragOver && "animate-pulseSoft")}>
          <CloudUpload size={19} />
        </div>
        <div className="font-heading font-semibold text-[14px] text-brand-ink">Drop documents here, or click to browse</div>
        <p className="text-[12px] text-brand-slate/70 mt-1">
          PDF, XLSX, CSV, DOCX, TXT · photographs &amp; scans request manual keying (no OCR in this prototype). Duplicate files are detected automatically.
        </p>
      </div>

      {/* Stage checklist */}
      <div className="space-y-7">
        {Object.entries(grouped).map(([stageS, reqs]) => {
          const stage = Number(stageS);
          const stageDocs = reqs.flatMap((r) => docsByRequirement[r.id] ?? []);
          const stageDone = reqs.filter((r) => (docsByRequirement[r.id] ?? []).some((d) => d.status === "approved")).length;
          return (
            <section key={stageS}>
              <div className="flex items-center gap-3 mb-3">
                <span className="h-7 w-7 rounded-lg bg-[#064E50] text-white text-[12px] font-bold flex items-center justify-center shrink-0">{stage}</span>
                <h2 className="font-heading font-bold text-[15.5px] text-brand-ink">{STAGE_LABELS[stage]}</h2>
                <div className="flex-1 max-w-[220px]">
                  <Progress value={(stageDone / reqs.length) * 100} tone={stageDone === reqs.length ? "lime" : "turq"} />
                </div>
                <span className="text-[11.5px] text-brand-slate/70 font-semibold num-tabular">{stageDone}/{reqs.length}</span>
              </div>
              <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
                {reqs.map((req) => {
                  const rdocs = docsByRequirement[req.id] ?? [];
                  const approved = rdocs.some((d) => d.status === "approved");
                  const pending = rdocs.filter((d) => ["extracted", "manual-entry", "error", "processing", "inbox"].includes(d.status));
                  const expected = req.expectedCount;
                  return (
                    <GlassCard key={req.id} className={cn("p-4 flex flex-col gap-2.5", approved && "border-lime-300/40")}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {approved ? <CheckCircle2 size={13} className="text-[#38B84A] shrink-0" /> : pending.length ? <FileWarning size={13} className="text-[#F4B740] shrink-0" /> : <CloudUpload size={13} className="text-[#064E50]/40 shrink-0" />}
                            <span className="font-heading font-semibold text-[13px] text-brand-ink leading-tight">{req.short}</span>
                          </div>
                          <p className="text-[10.5px] text-brand-slate/60 leading-snug mt-1 line-clamp-2">{req.why}</p>
                        </div>
                        <Badge tone={approved ? "lime" : pending.length ? "amber" : "outline"}>
                          {approved ? "Approved" : pending.length ? `${pending.length} pending` : "Not uploaded"}
                        </Badge>
                      </div>
                      {(expected ?? (approved && rdocs.length > 0)) !== undefined && (
                        <div className="text-[10.5px] text-brand-slate/65 num-tabular">
                          {approved ? `${rdocs.filter((d) => d.status === "approved").length} approved` : "0 approved"}
                          {expected ? ` (expected ≈ ${expected})` : ""}
                        </div>
                      )}
                      <div className="flex flex-wrap gap-1">
                        {req.expectedFields.slice(0, 3).map((f) => (
                          <span key={f} className="text-[9.5px] px-1.5 py-0.5 rounded bg-[#064E50]/6 text-[#064E50]/75 font-medium">{f}</span>
                        ))}
                        {req.expectedFields.length > 3 && <span className="text-[9.5px] text-brand-slate/55">+{req.expectedFields.length - 3}</span>}
                      </div>
                      <div className="flex items-center gap-1.5 mt-auto pt-1">
                        <Button
                          size="sm"
                          variant={approved ? "glass" : "primary"}
                          onClick={() => {
                            setReplacementFor({ docId: "", requirementId: req.id, requirementName: req.name, docType: req.docType });
                            fileRef.current?.click();
                          }}
                        >
                          <CloudUpload size={13} /> {approved ? "Add another" : "Upload"}
                        </Button>
                        {rdocs.length > 0 && (
                          <Button size="sm" variant="ghost" onClick={() => setDrawDocId(rdocs[0].id)}>
                            Open ({rdocs.length})
                          </Button>
                        )}
                        {req.mandatory === "required" && (
                          <span className="ml-auto" title="Required for full inventory">
                            <Lock size={11} className="text-[#064E50]/40" />
                          </span>
                        )}
                      </div>
                      {rdocs.length > 0 && (
                        <div className="border-t border-[#064E50]/8 pt-2 mt-1 space-y-1">
                          {rdocs.slice(0, 4).map((d) => (
                            <button
                              key={d.id}
                              onClick={() => setDrawDocId(d.id)}
                              className="w-full flex items-center gap-2 text-left group/row"
                            >
                              <FileText size={11} className="text-[#064E50]/50 shrink-0" />
                              <span className="text-[11px] text-brand-slate/85 truncate flex-1 group-hover/row:text-brand-deep">{d.fileName}</span>
                              <DocStatusChip status={d.status} />
                            </button>
                          ))}
                          {rdocs.length > 4 && <div className="text-[10px] text-brand-slate/55 pl-[19px]">+{rdocs.length - 4} more…</div>}
                        </div>
                      )}
                    </GlassCard>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Inbox (unmatched) documents */}
      {docs.filter((d) => d.requirementId === "inbox").length > 0 && (
        <GlassCard className="mt-8">
          <div className="flex items-center gap-2.5 mb-3">
            <Inbox size={16} className="text-[#064E50]" />
            <h3 className="font-heading font-semibold text-[14px]">General inbox</h3>
            <span className="text-[11px] text-brand-slate/60">files Loop Alpha could not tie to a checklist slot automatically</span>
          </div>
          <div className="grid md:grid-cols-2 gap-2">
            {docs.filter((d) => d.requirementId === "inbox").map((d) => (
              <button key={d.id} onClick={() => setDrawDocId(d.id)} className="flex items-center gap-2 rounded-xl border border-[#064E50]/10 bg-white/40 hover:bg-white/70 px-3 py-2 text-left">
                <FileText size={13} className="text-[#064E50]/60" />
                <span className="text-[12px] font-medium text-brand-ink truncate flex-1">{d.fileName}</span>
                <DocStatusChip status={d.status} />
              </button>
            ))}
          </div>
        </GlassCard>
      )}

      <DocDrawer
        doc={drawnDoc}
        onClose={() => setDrawDocId(null)}
        onApprove={(doc, extractionEdits) => {
          if (!company) return;
          const { records } = buildRecordsFromExtraction(doc, extractionEdits, company);
          if (records.length > 0) {
            approveDocRecords(doc.id, records);
            updateDoc(doc.id, { status: "approved", notes: doc.notes });
            toast({
              title: "Approved & added to evidence base",
              body: `${records.length} data record${records.length === 1 ? "" : "s"} now drive dashboards. Every figure stays traceable to ${doc.fileName}.`,
              tone: "success",
            });
          } else {
            updateDoc(doc.id, { status: "approved" });
            toast({ title: "Marked as approved evidence", body: `${doc.fileName} is available to reports (no numeric records).`, tone: "success" });
          }
          setDrawDocId(null);
        }}
        onReject={(docId, reason) => {
          updateDoc(docId, { status: "error", error: "Rejected by reviewer: " + reason });
          toast({ title: "Document flagged", body: "It stays in the list so the audit trail records your decision.", tone: "warn" });
          setDrawDocId(null);
        }}
        onRemove={(docId) => {
          removeDoc(docId);
          toast({ title: "Document removed", body: "Any records sourced from it became superseded.", tone: "info" });
          setDrawDocId(null);
        }}
      />
    </div>
  );
}

function DocStatusChip({ status }: { status: CompanyDoc["status"] }) {
  const tone =
    status === "approved" ? "lime" : status === "extracted" || status === "manual-entry" ? "amber" : status === "error" ? "coral" : "turq";
  const labels: Record<string, string> = {
    approved: "approved",
    extracted: "review",
    "manual-entry": "key data",
    error: "flagged",
    inbox: "queued",
    processing: "processing",
  };
  return <Badge tone={tone as "lime" | "amber" | "coral" | "turq"}>{labels[status]}</Badge>;
}

/* =============================== Drawer =============================== */
function DocDrawer({
  doc,
  onClose,
  onApprove,
  onReject,
  onRemove,
}: {
  doc: CompanyDoc | null;
  onClose: () => void;
  onApprove: (doc: CompanyDoc, extraction: NonNullable<CompanyDoc["extraction"]>) => void;
  onReject: (docId: string, reason: string) => void;
  onRemove: (docId: string) => void;
}) {
  const storeAudit = useStore((s) => s.audit);
  const [fields, setFields] = useState<Record<string, ExtractedField>>({});
  const [rows, setRows] = useState<ExtractedRow[]>([]);
  const [rejectMode, setRejectMode] = useState(false);
  const [rejectReason, setRejectReason] = useState("");

  useEffect(() => {
    setFields(doc?.extraction ? structuredClone(doc.extraction.fields) : {});
    setRows(doc?.extraction ? structuredClone(doc.extraction.rows) : []);
    setRejectMode(false);
    setRejectReason("");
  }, [doc?.id, doc?.status]);

  if (!doc) return null;
  const ex = doc.extraction;
  const processing = doc.status === "processing" || doc.status === "inbox";
  const isManual = doc.status === "manual-entry" || ex?.method === "manual-entry-required";
  const awaiting = doc.status === "extracted" || isManual;
  const docAudit = storeAudit.filter((a) => a.docId === doc.id).slice(0, 6);
  const rowKeys = Array.from(new Set(rows.flatMap((r) => Object.keys(r.fields)))).filter((k) => k !== "month");

  const saveApprove = () => {
    if (!ex) {
      onApprove(doc, { docType: doc.docType, method: "manual-approval", confidence: 0, fields: {}, rows: [], warnings: [] });
      return;
    }
    onApprove(doc, { ...ex, fields, rows });
  };

  return (
    <Drawer
      open={!!doc}
      onClose={onClose}
      title={doc.fileName}
      subtitle={`${doc.requirementName} · ${(doc.sizeBytes / 1024).toFixed(1)} KB · ${new Date(doc.uploadedAt).toLocaleString()}`}
      width="max-w-[780px]"
      footer={
        awaiting ? (
          <div className="w-full">
            {rejectMode ? (
              <div className="flex items-center gap-2">
                <Input placeholder="Why is this document not acceptable?" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} className="flex-1" />
                <Button variant="danger" size="sm" disabled={!rejectReason.trim()} onClick={() => { onReject(doc.id, rejectReason); }}>
                  Flag document
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setRejectMode(false)}>Cancel</Button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex gap-2">
                  {doc.fileId && (
                    <Button variant="ghost" size="sm" onClick={() => downloadStoredFile(doc)}>
                      <Download size={13} /> View original
                    </Button>
                  )}
                  <Button variant="ghost" size="sm" onClick={() => setRejectMode(true)}>
                    <AlertTriangle size={13} /> Flag
                  </Button>
                </div>
                <div className="flex gap-2">
                  <Button variant="glass" size="sm" onClick={() => onRemove(doc.id)}>
                    <Trash2 size={13} /> Remove
                  </Button>
                  <Button size="sm" onClick={saveApprove}>
                    <ShieldCheck size={14} /> {isManual || (ex && rowKeys.length === 0 && Object.keys(fields).length > 0) ? "Approve & add records" : "Approve"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        ) : doc.status === "approved" ? (
          <div className="w-full flex items-center justify-between">
            <Badge tone="lime"><CheckCircle2 size={11} /> Approved — included in dashboards</Badge>
            {doc.fileId && (
              <Button variant="ghost" size="sm" onClick={() => downloadStoredFile(doc)}>
                <Download size={13} /> View original
              </Button>
            )}
          </div>
        ) : (
          <Badge tone="coral"><AlertTriangle size={11} /> {doc.status === "error" ? "Flagged — re-upload a corrected document" : "Processing"}</Badge>
        )
      }
    >
      {/* pipeline */}
      <div className="glass rounded-2xl p-4 mb-5">
        <div className="flex items-center gap-2 mb-3">
          {processing ? <Loader2 size={15} className="animate-spin text-[#12C7C4]" /> : doc.status === "approved" ? <PackageCheck size={15} className="text-[#38B84A]" /> : awaiting ? <ClipboardList size={15} className="text-[#F4B740]" /> : <FileWarning size={15} className="text-[#F07867]" />}
          <span className="font-heading font-semibold text-[13.5px]">
            {processing ? "Extraction pipeline running…" : doc.status === "approved" ? "Human-approved data" : awaiting ? "Human review required" : "Flagged"}
          </span>
          {doc.isSynthetic && <Badge tone="outline">synthetic</Badge>}
        </div>
        <div className="space-y-1.5">
          {PIPE_STAGES.map((label, i) => {
            const stageNum = i + 1;
            const done = doc.pipelineStage > stageNum || doc.status === "approved";
            const active = doc.pipelineStage === stageNum;
            return (
              <div key={label} className="flex items-center gap-2">
                <span
                  className={cn(
                    "h-1.5 rounded-full transition-all",
                    done ? "w-3 bg-[#38B84A]" : active ? "w-5 bg-[#12C7C4]" : "w-3 bg-[#064E50]/15"
                  )}
                />
                <span className={cn("text-[11.5px]", done ? "text-brand-slate line-through" : active ? "text-brand-deep font-semibold" : "text-brand-slate/60")}>
                  {label}
                </span>
                {active && <Loader2 size={11} className="animate-spin text-[#12C7C4]" />}
              </div>
            );
          })}
        </div>
      </div>

      {/* warnings */}
      {ex?.warnings?.length ? (
        <div className="amber-chip rounded-xl p-3.5 mb-5">
          <div className="flex items-center gap-1.5 text-[#7a5205] font-semibold text-[12px] mb-1.5">
            <AlertTriangle size={13} /> Data quality findings ({ex.warnings.length})
          </div>
          <ul className="space-y-1">
            {ex.warnings.map((w, i) => (
              <li key={i} className="text-[12px] text-[#7a5205]/90 leading-snug">· {w}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {isManual && ex?.method === "manual-entry-required" && (
        <div className="coral-chip rounded-xl p-3.5 mb-5">
          <div className="flex items-center gap-1.5 text-[#8f3427] font-semibold text-[12px] mb-1">
            <Lock size={12} /> Photo/scanned documents are not auto-extracted
          </div>
          <p className="text-[12px] text-[#8f3427]/90 leading-snug">
            This prototype defers OCR. Type the key figures below exactly as printed — they will carry the same provenance and approval trail as any other document.
          </p>
        </div>
      )}

      {/* fields */}
      {(awaiting || doc.status === "approved") && ex && (
        <>
          <SectionTitle title="Extracted fields" hint="Values read from the file. Edit anything before approving — corrections are logged." />
          <div className="grid sm:grid-cols-2 gap-2.5 mb-6">
            {Object.entries(fields).map(([key, fld]) => {
              const lock = key === "_duplicate";
              const value = fld.display ?? (fld.value ?? "");
              return (
                <div key={key} className={cn("rounded-xl border p-3", lock ? "coral-chip" : "border-[#064E50]/12 bg-white/45")}>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-[10.5px] font-bold uppercase tracking-[0.05em] text-brand-slate/70">{humanize(key)}</span>
                    <span className="flex items-center gap-1">
                      {fld.unit && <span className="text-[9.5px] px-1 rounded bg-[#064E50]/8 text-[#064E50] font-semibold">{fld.unit}</span>}
                      <ConfidenceDot c={fld.confidence} flag={fld.flag} />
                    </span>
                  </div>
                  {lock ? (
                    <div className="text-[12px] text-[#8f3427] font-semibold">{String(fld.note ?? "Duplicate of another upload")}</div>
                  ) : awaiting ? (
                    <Input
                      value={String(value)}
                      onChange={(e) =>
                        setFields((prev) => {
                          const nf = { ...prev };
                          const raw = e.target.value;
                          const asNum = Number(raw.replace(/[\s,]/g, ""));
                          nf[key] = { ...fld, value: raw !== "" && isFinite(asNum) && /^[\d.,\-]+$/.test(raw) ? asNum : raw, display: undefined, flag: undefined };
                          return nf;
                        })
                      }
                      className="!h-9 text-[13px]"
                    />
                  ) : (
                    <div className="num-tabular text-[14px] font-semibold text-brand-ink">
                      {typeof value === "number" ? value.toLocaleString("en-US") : String(value) || "—"}
                    </div>
                  )}
                  {awaiting && fld.flag === "missing" && (
                    <div className="text-[10px] text-[#c0402e] mt-1 font-medium">Not found in the file — type it from the original.</div>
                  )}
                </div>
              );
            })}
            {isManual && (
              <div className="rounded-xl border border-dashed border-[#064E50]/20 p-3">
                <div className="text-[10.5px] font-bold uppercase tracking-[0.05em] text-brand-slate/70 mb-1.5">Key figures (manual)</div>
                <ManualEntryHint docType={doc.docType} onAdd={(k, v) => setFields((p) => ({ ...p, [k]: { value: v, confidence: 1 } }))} />
              </div>
            )}
          </div>
        </>
      )}

      {/* rows */}
      {(awaiting || doc.status === "approved") && (ex?.rows?.length ?? 0) + (isManual ? 1 : 0) > 0 && !isManualOnly(doc) && (
        <>
          <SectionTitle title={ex?.method === "xlsx-cells" || ex?.method === "csv-parse" ? "Extracted rows" : "Recognised line items"} hint={awaiting ? "Each approved row becomes one or more monthly records." : undefined} />
          <div className="glass rounded-2xl p-0 overflow-hidden mb-6">
            <div className="overflow-x-auto">
              <table className="w-full text-[12px]">
                <thead>
                  <tr className="bg-[#064E50]/8 text-brand-deep">
                    <th className="text-left py-2 px-3 font-semibold whitespace-nowrap">Month</th>
                    {rowKeys.map((k) => (
                      <th key={k} className="text-left py-2 px-3 font-semibold whitespace-nowrap">{humanize(k)}</th>
                    ))}
                    {awaiting && <th className="px-2"></th>}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, ri) => (
                    <tr key={ri} className="border-t border-[#064E50]/8">
                      <td className="py-1.5 px-3 whitespace-nowrap num-tabular">
                        {awaiting ? (
                          <Input
                            value={String(r.fields.month ?? "")}
                            onChange={(e) => setRows((prev) => prev.map((x, i) => (i === ri ? { fields: { ...x.fields, month: e.target.value } } : x)))}
                            className="!h-7 !px-2 text-[12px] w-[92px]"
                          />
                        ) : (
                          String(r.fields.month ?? "—")
                        )}
                      </td>
                      {rowKeys.map((k) => {
                        const v = r.fields[k];
                        return (
                          <td key={k} className="py-1.5 px-1">
                            {awaiting ? (
                              <Input
                                value={v === undefined ? "" : String(v)}
                                onChange={(e) =>
                                  setRows((prev) => {
                                    const next = prev.map((x, i) => (i === ri ? { fields: { ...x.fields } } : x));
                                    const raw = e.target.value;
                                    const asNum = Number(raw.replace(/[\s,]/g, ""));
                                    next[ri].fields[k] = raw !== "" && isFinite(asNum) && /^[\d.,\-]+$/.test(raw) ? asNum : raw === "" ? undefined : raw;
                                    return next;
                                  })
                                }
                                className="!h-7 !px-2 text-[12px] w-[104px]"
                              />
                            ) : (
                              <span className="num-tabular px-2">{typeof v === "number" ? v.toLocaleString("en-US") : (v ?? "—")}</span>
                            )}
                          </td>
                        );
                      })}
                      {awaiting && (
                        <td className="px-2">
                          <button onClick={() => setRows((prev) => prev.filter((_, i) => i !== ri))} className="text-[#F07867] hover:text-[#c0402e]" aria-label="Remove row">
                            <X size={13} />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          {awaiting && (
            <Button variant="ghost" size="sm" className="mb-6" onClick={() => setRows((prev) => [...prev, { fields: Object.fromEntries(rowKeys.map((k) => [k, undefined])) }])}>
              + Add row
            </Button>
          )}
        </>
      )}

      {/* meta */}
      <AnimatePresence>
        {ex && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-3 gap-2 mb-5">
            <MetaChip label="Method" value={ex.method} />
            <MetaChip label="Pages" value={String(ex.pages ?? "—")} />
            <MetaChip label="Overall confidence" value={`${Math.round(ex.confidence * 100)}%`} />
          </motion.div>
        )}
      </AnimatePresence>

      {docAudit.length > 0 && (
        <>
          <SectionTitle title="Audit trail (this document)" />
          <div className="space-y-1.5 mb-4">
            {docAudit.map((a) => (
              <div key={a.id} className="text-[11.5px] text-brand-slate/75 flex items-center gap-2">
                <RefreshCcw size={10} className="text-[#12C7C4] shrink-0" />
                <span>{a.message}</span>
                <span className="ml-auto text-[10px] whitespace-nowrap">{new Date(a.at).toLocaleTimeString()}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </Drawer>
  );
}

function isManualOnly(doc: CompanyDoc): boolean {
  return false;
}

function ManualEntryHint({ docType, onAdd }: { docType: DocType; onAdd: (key: string, value: string | number) => void }) {
  const [key, setKey] = useState("");
  const [val, setVal] = useState("");
  const suggestions: Record<string, string[]> = {
    "utility.electricity": ["period", "kwh", "amount"],
    "utility.water": ["period", "m3", "amount"],
    "fuel.invoice": ["date", "dieselLitres", "amount"],
    default: ["period", "value", "amount"],
  };
  const keys = suggestions[docType] ?? suggestions.default;
  return (
    <div className="flex flex-col gap-1.5">
      <Input list="mfk" value={key} onChange={(e) => setKey(e.target.value)} placeholder={`Field (${keys.join(", ")})`} className="!h-8 text-[12px]" />
      <datalist id="mfk">
        {keys.map((k) => (
          <option key={k} value={k} />
        ))}
      </datalist>
      <Input value={val} onChange={(e) => setVal(e.target.value)} placeholder="Value" className="!h-8 text-[12px]" />
      <Button
        size="sm"
        variant="glass"
        onClick={() => {
          if (!key.trim() || !val.trim()) return;
          const asNum = Number(val.replace(/[\s,]/g, ""));
          onAdd(key.trim(), isFinite(asNum) ? asNum : val.trim());
          setVal("");
        }}
      >
        Add field
      </Button>
    </div>
  );
}

function SectionTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="flex items-baseline gap-2 mb-2 mt-1">
      <h4 className="font-heading font-bold text-[13px] text-brand-ink">{title}</h4>
      {hint && <span className="text-[10.5px] text-brand-slate/60">{hint}</span>}
    </div>
  );
}

function MetaChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[#064E50]/10 bg-white/40 px-3 py-2">
      <div className="text-[9.5px] font-bold uppercase tracking-[0.06em] text-brand-slate/60">{label}</div>
      <div className="text-[12px] font-semibold text-brand-ink truncate">{value}</div>
    </div>
  );
}

function ConfidenceDot({ c, flag }: { c: number; flag?: ExtractedField["flag"] }) {
  const color = flag === "missing" ? "#F07867" : flag ? "#F4B740" : c > 0.8 ? "#38B84A" : c > 0.5 ? "#F4B740" : "#F07867";
  const title = flag === "missing" ? "Not found — manual entry needed" : flag ? `Flag: ${flag}` : `Extraction confidence ${Math.round(c * 100)}%`;
  return (
    <span
      title={title}
      className="h-2 w-2 rounded-full inline-block shrink-0"
      style={{ background: color, boxShadow: `0 0 0 3px ${color}22` }}
    />
  );
}
