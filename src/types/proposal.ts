// AI proposals waiting for a person's decision. Mirrors modules/proposals in the backend
// (handler.go View, proposals.go Evidence).

/** DENIED is only ever seen in the answer to a deny call: the server deletes the row. */
export type ProposalStatus = "PROPOSED" | "APPROVED" | "DENIED" | "SUPERSEDED";

export type EvidenceKind = "WEB" | "DOCUMENT" | "PROFILE";

export type ConfidenceBand = "LOW" | "MEDIUM" | "HIGH";

export interface ProposalEvidence {
  kind: EvidenceKind;
  url?: string;
  title?: string;
  publisher?: string;
  document_id?: string;
  version?: number;
  page?: number;
  /** profile field, for PROFILE evidence */
  field?: string;
  quote?: string;
  published_at?: string;
  retrieved_at?: string;
  step_id?: string;
}

export interface Proposal {
  id: string;
  type: string;
  status: ProposalStatus;
  feature: string;
  run_id: string | null;
  /** ACCOUNT | CONTACT | DOCUMENT, or empty */
  subject_kind: string;
  subject_id: string | null;
  /** Name of the company or person, empty when unknown or the viewer may not see profiles. */
  subject_name: string;
  summary: string;
  evidence: ProposalEvidence[];
  /** The AI's own estimate, 0 to 1. Advisory only: never sort, filter or select by it. */
  confidence: number;
  band: ConfidenceBand;
  confidence_reason: string;
  warnings: string[];
  /** Type-specific JSON, as the AI proposed it. May be null. */
  content: unknown;
  /** The reviewer's saved version. Absent when nothing was edited. */
  edited?: unknown;
  edited_by: string | null;
  edited_at: string | null;
  model: string;
  decided_by: string | null;
  decided_at: string | null;
  reason: string;
  created_at: string;
  updated_at: string;
}

export interface ProposalList {
  items: Proposal[];
  total: number;
}

export interface ProposalQuery {
  /** leave out for every status */
  status?: ProposalStatus;
  feature?: string;
  subject_kind?: string;
  subject_id?: string;
  limit?: number;
  offset?: number;
}
