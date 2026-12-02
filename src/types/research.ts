// ResearchIQ: web and document research on a company. One request makes one report with six
// sections, and each section is one run. Money is in micro US dollars.

export type ResearchRunStatus = "QUEUED" | "RUNNING" | "WAITING" | "SUCCEEDED" | "REDUCED" | "FAILED" | "CANCELLED";

export type ResearchTrigger = "MANUAL" | "COMPANY_CREATED" | "CAPTURE";

export type ResearchStepKind = "SEARCH" | "FETCH" | "RECORD" | "DOCUMENT" | "PROPOSAL" | "NOTE";

export type ResearchReportStatus = "RUNNING" | "SUCCEEDED" | "REDUCED" | "FAILED" | "CANCELLED";

export type ResearchSectionKey = "brief" | "company" | "people" | "news" | "risk" | "social";

export type ResearchSectionStatus = "WAITING" | "RUNNING" | "DONE" | "PARTIAL" | "FAILED" | "CANCELLED" | "SKIPPED";

export type ResearchTone = "POSITIVE" | "NEGATIVE" | "NEUTRAL";

/** The run behind one section, as the run log returns it. */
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

export interface ResearchFinding {
  id: string;
  title: string;
  detail: string;
  /** YYYY-MM-DD */
  occurred_on: string | null;
  tone: ResearchTone;
  /** True when a quote was checked against the page text. */
  verified: boolean;
  sources: ResearchSource[];
}

/** What the findings mean for the user's own organisation. */
export interface ResearchBrief {
  overview: string;
  fit: string;
  connections: string;
  opening: string;
  next_steps: string[];
  assumptions: string;
}

export interface ResearchSection {
  key: ResearchSectionKey;
  title: string;
  status: ResearchSectionStatus;
  /** Empty, or why the section failed, stopped early or was skipped. */
  message: string;
  /** Empty, or the AI's closing sentences. */
  summary: string;
  /** Empty when there is no run yet. */
  run_id: string;
  /** True when the server withheld this section from the viewer. */
  hidden: boolean;
  /** Always empty for the brief. */
  findings: ResearchFinding[];
  /** The searches the section ran. */
  searched: string[];
  /** Only on the "brief" section. */
  brief: ResearchBrief | null;
}

export interface ResearchReportSummary {
  id: string;
  status: ResearchReportStatus;
  reason: string;
  trigger: ResearchTrigger;
  started_by_name: string;
  created_at: string;
  finished_at: string | null;
  cost_micro_usd: number;
}

export interface ResearchReport extends ResearchReportSummary {
  /** Plain-English outcome, empty while the report is active. */
  message: string;
  focus: string;
  can_cancel: boolean;
  /** All six, in the order they are shown. */
  sections: ResearchSection[];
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
  /** The newest report. */
  report: ResearchReport | null;
  /** Older reports, newest first, at most 10. */
  history: ResearchReportSummary[];
  spend: ResearchSpend;
  /** Research suggestions this viewer can review. */
  pending_count: number;
}

/** The "About your business" text, shared by the whole organisation. */
export interface ResearchSettings {
  about: string;
  can_edit: boolean;
}
