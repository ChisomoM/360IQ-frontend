/** Deals: see backend/docs/DEALS_API.md, the published contract. */

export type StageKind = "OPEN" | "WON" | "LOST";
export type DealStatus = "open" | "won" | "lost";

export interface Ref {
  id: string;
  name: string;
}

export interface StageRef {
  id: string;
  key: string;
  name: string;
  kind: StageKind;
  position: number;
}

export interface Deal {
  id: string;
  reference: string;
  title: string;
  company: Ref;
  main_contact: Ref | null;
  owner: Ref;
  stage: StageRef;
  status: DealStatus;
  amount: number | null;
  currency: string;
  amount_display: string;
  value_masked: boolean;
  base_amount: number | null;
  base_amount_display: string;
  expected_close_date: string | null;
  close_date: string | null;
  next_step: string;
  next_step_date: string | null;
  competitors: string[];
  loss_reason: { id: string; label: string } | null;
  loss_note: string;
  source: string;
  lead_source: string;
  lead_capture_id: string | null;
  external_ref: string;
  stage_entered_at: string;
  days_in_stage: number;
  expected_days: number | null;
  stuck: boolean;
  next_step_overdue: boolean;
  age_days: number;
  created_at: string;
  updated_at: string;
}

export interface CommitteeMember {
  contact_id: string;
  name: string;
  job_title: string;
  company: string;
  email: string;
  phone: string;
  role: string;
  is_main: boolean;
}

export interface HistoryItem {
  id: string;
  from_stage: Ref | null;
  to_stage: Ref;
  to_kind: StageKind;
  moved_by: string;
  moved_by_id: string;
  moved_at: string;
  days_in_stage: number;
  override: boolean;
  override_reason: string;
  missing_fields: string[];
  amount_display: string;
  system: boolean;
  note: string;
}

export interface MissingField {
  field: string;
  label: string;
}

export interface StageGate {
  stage_id: string;
  name: string;
  kind: StageKind;
  missing: MissingField[];
}

export interface ContractRef {
  id: string;
  title: string;
  deal_id: string;
  end_date: string | null;
}

export interface DealDetail extends Deal {
  committee: CommitteeMember[];
  history: HistoryItem[];
  gates: StageGate[];
  next_stage: { id: string; name: string; missing: MissingField[] } | null;
  contracts: ContractRef[];
  unlinked_contracts: ContractRef[];
  qualification: { key: string; value: string; source: string; answered_at: string }[];
  can: { edit: boolean; move: boolean; override_gate: boolean; view_value: boolean; add_contract: boolean; link_contracts: boolean };
}

export interface StageConfig {
  id: string;
  key: string;
  name: string;
  kind: StageKind;
  position: number;
  required_fields: string[];
  probability: number | null;
  expected_days: number | null;
  deal_count: number;
}

export interface RateView {
  id: string;
  currency: string;
  rate: number;
  effective_date: string;
  set_by: string;
  created_at: string;
  current: boolean;
}

export interface DealMeta {
  stages: StageConfig[];
  loss_reasons: { id: string; label: string; archived: boolean }[];
  currencies: string[];
  base_currency: string;
  gate_fields: { code: string; label: string }[];
  buying_roles: string[];
  sources: string[];
  rates: RateView[];
  rates_stale: boolean;
  stale_currencies: string[];
  can: { view: boolean; manage: boolean; view_value: boolean; override_gate: boolean; configure: boolean; view_all: boolean };
}

export interface DealPage {
  items: Deal[];
  total: number;
  page: number;
  page_size: number;
}

export interface Total {
  count: number;
  total: number | null;
  total_display: string;
}

export interface DealSummary {
  base_currency: string;
  approximate: boolean;
  rates_as_of: string;
  closed_converted_at: string;
  rates_stale: boolean;
  stale_currencies: string[];
  value_masked: boolean;
  open: Total;
  won: Total;
  lost: Total;
  by_stage: (Total & { stage_id: string; name: string; kind: StageKind })[];
  by_currency: { currency: string; count: number; amount: number | null; amount_display: string }[];
  unconverted: { currency: string; count: number }[];
}

/** Editable fields, as the edit and move calls take them. */
export interface DealFields {
  title?: string;
  owner_id?: string;
  amount?: number | null;
  currency?: string;
  expected_close_date?: string | null;
  close_date?: string | null;
  next_step?: string;
  next_step_date?: string | null;
  competitors?: string[];
  lead_source?: string;
  external_ref?: string;
  loss_reason_id?: string | null;
  loss_note?: string;
}

export interface DealFilters {
  q?: string;
  stage_id?: string;
  status?: string;
  owner_id?: string;
  company_id?: string;
  currency?: string;
  min_value?: string;
  max_value?: string;
  close_from?: string;
  close_to?: string;
  overdue?: string;
  stuck?: string;
  sort?: string;
  page?: string;
  page_size?: string;
}

/** The 422 answer of a move the gate refuses. */
export interface GateBlock {
  code: "GATE_BLOCKED";
  stage: { id: string; name: string };
  missing: MissingField[];
  can_override: boolean;
  locked: boolean;
}
