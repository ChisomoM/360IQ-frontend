// ResearchIQ: web and document research on a company. Money is in micro US dollars.

export type ResearchRunStatus = "QUEUED" | "RUNNING" | "WAITING" | "SUCCEEDED" | "REDUCED" | "FAILED" | "CANCELLED";

export type ResearchTrigger = "MANUAL" | "COMPANY_CREATED";

export type ResearchStepKind = "SEARCH" | "FETCH" | "RECORD" | "DOCUMENT" | "PROPOSAL" | "NOTE";

export interface ResearchRun {
  id: string;
  status: ResearchRunStatus;
  stop_reason: string;
  /** Plain-English outcome, empty while the run is active. */
  message: string;
  reason: string;
  focus: string;
  trigger: ResearchTrigger;
  started_by: string;
  started_by_name: string;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  cost_micro_usd: number;
  searches: number;
  fetches: number;
  proposal_count: number;
  can_cancel: boolean;
}

export interface ResearchSpend {
  period_days: number;
  spent_micro_usd: number;
  cap_micro_usd: number;
}

export interface ResearchOverview {
  available: boolean;
  unavailable_reason: string;
  can_start: boolean;
  start_blocked_reason: string;
  /** Newest first, at most 20. */
  runs: ResearchRun[];
  spend: ResearchSpend;
  /** Research suggestions this viewer can review. */
  pending_count: number;
}

export interface ResearchSource {
  kind: string;
  url?: string;
  title?: string;
  publisher?: string;
  document_id?: string;
  page?: number;
  published_at?: string | null;
  retrieved_at?: string | null;
}

export interface ResearchStep {
  seq: number;
  kind: ResearchStepKind;
  title: string;
  detail: string;
  is_error: boolean;
  /** True when the server withheld this step from the viewer. */
  hidden: boolean;
  at: string;
  sources: ResearchSource[];
}

export interface ResearchRunLog {
  run: ResearchRun;
  steps: ResearchStep[];
}
