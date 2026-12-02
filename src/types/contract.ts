/** ContractIQ: the contract layer on a document. Mirrors modules/contracts on the backend. */

export type TermKind = "DATE" | "DURATION" | "AMOUNT" | "RENEWAL" | "TEXT";
export type Review = "PENDING" | "CONFIRMED" | "EDITED" | "REJECTED";
export type ContractStatus =
  | "READING"
  | "NEEDS_TERMS"
  | "NO_DATES"
  | "NOT_STARTED"
  | "ACTIVE"
  | "NOTICE_OPEN"
  | "EXPIRING"
  | "EXPIRED";
export type Stage = "QUEUED" | "READING" | "READING_SCAN" | "EXTRACTING" | "CHECKING" | "DONE" | "FAILED";

export interface TermSpec {
  key: string;
  label: string;
  kind: TermKind;
  multi: boolean;
  category: string;
}

export interface ContractMeta {
  terms: TermSpec[];
  statuses: Record<ContractStatus, string>;
  uncertain_below: number;
  ai_available: boolean;
  can_manage: boolean;
  notice_window: number;
}

export interface ContractTerm {
  id: string;
  key: string;
  label: string;
  kind: TermKind;
  source: "AI" | "USER";
  value: string;
  ai_value: string;
  user_value: string;
  quote: string;
  page: number;
  clause: string;
  citation: string;
  confidence: number;
  uncertain: boolean;
  uncertain_reason: string;
  quote_found: boolean;
  review: Review;
  counts: boolean;
  reviewed_by: string;
  reviewed_at: string | null;
}

export interface Ref {
  id: string;
  name: string;
}

export interface Contract {
  id: string;
  title: string;
  company: Ref;
  document_id: string;
  document_title: string;
  file_name: string;
  deal_id: string;
  /** the linked deal's id; deal_id holds its reference, or an id typed before deals existed */
  deal_ref: string | null;
  deal?: { id: string; reference: string; title: string; visible: boolean };
  stage: Stage;
  stage_message?: string;
  read_method: "TEXT" | "SCAN" | "MANUAL" | "";
  page_count: number;
  newer_version: boolean;
  /** Confirmed signing date (YYYY-MM-DD), set when everyone has signed through 360IQ e-signature. */
  signed_date?: string | null;
  status: ContractStatus;
  status_label: string;
  start_date: string | null;
  term_start: string | null;
  end_date: string | null;
  notice_deadline: string | null;
  next_key_date: string | null;
  next_key_kind: "NOTICE" | "EXPIRY" | "START" | "";
  dates_confirmed: boolean;
  end_worked_out: boolean;
  renewed: boolean;
  renewal_type: "AUTO" | "MANUAL" | "NONE" | "";
  notice_period: string;
  contract_value: string;
  pending_count: number;
  uncertain_count: number;
  created_at: string;
  read_finished_at: string | null;
  terms?: ContractTerm[];
  signers?: Ref[];
  file_hash?: string;
  document_version?: number;
}

export interface ContractAlert {
  id: string;
  contract_id: string;
  contract_title: string;
  company_name: string;
  kind: "NOTICE" | "EXPIRY";
  due_date: string;
  lead_days: number;
  unconfirmed: boolean;
  read: boolean;
  created_at: string;
}
