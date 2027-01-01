/* ============================================================================
 * Loop Alpha — RecordFactory
 * Central helper to build OperationalRecord objects with consistent evidence
 * labelling and IDs. Used by approval flow, quick demo and synthetic loaders.
 * ========================================================================== */
import type { Company, OperationalRecord } from "@/lib/domain";
import { uid } from "@/lib/store";

export interface MakeArgs {
  metric: string;
  value: number;
  month: string;
  sourceDoc?: string;
  sourceDocIds?: string[];
  amount?: number;
  currency?: string;
  facilityId?: string;
  evidence?: OperationalRecord["evidence"];
  isSynthetic?: boolean;
  notes?: string;
}

export class RecordFactory {
  constructor(private company: Company, private defaultEvidence: OperationalRecord["evidence"] = "extracted") {}

  make(a: MakeArgs): OperationalRecord {
    return {
      id: uid(),
      companyId: this.company.id,
      metric: a.metric,
      value: a.value,
      amount: a.amount,
      currency: a.currency ?? this.company.currency,
      month: a.month,
      facilityId: a.facilityId,
      sourceDocIds: a.sourceDocIds ?? [],
      sourceDocName: a.sourceDoc,
      evidence: a.evidence ?? this.defaultEvidence,
      status: "approved",
      createdAt: Date.now(),
      approvedAt: Date.now(),
      isSynthetic: a.isSynthetic ?? this.company.isSynthetic,
      notes: a.notes,
    };
  }
}
