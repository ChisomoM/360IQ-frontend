// Shared building blocks for the ResearchIQ screens. Status is always a word and an icon.

import { Clock, HelpCircle, Loader2, Lock, Search, XCircle } from "@/components/icons";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { ResearchReportStatus, ResearchRun, ResearchRunStatus, ResearchSection, ResearchTrigger } from "@/types/research";

const ACTIVE: ReadonlySet<ResearchRunStatus> = new Set<ResearchRunStatus>(["QUEUED", "RUNNING", "WAITING"]);

export function isActiveRun(run: Pick<ResearchRun, "status">): boolean {
  return ACTIVE.has(run.status);
}

function Working({ label }: { label: string }) {
  return (
    <StatusBadge tone="neutral">
      <Loader2 size={14} className="animate-spin" /> {label}
    </StatusBadge>
  );
}

function Cancelled() {
  return (
    <StatusBadge tone="neutral">
      <XCircle size={14} /> Cancelled
    </StatusBadge>
  );
}

function Unknown() {
  return (
    <StatusBadge tone="neutral">
      <HelpCircle size={14} /> Unknown
    </StatusBadge>
  );
}

export function RunStatusBadge({ status }: { status: ResearchRunStatus }) {
  switch (status) {
    case "QUEUED":
      return <StatusBadge tone="caution" label="Waiting to start" />;
    case "RUNNING":
      return <Working label="Researching" />;
    case "WAITING":
      return <StatusBadge tone="caution" label="Paused, will resume" />;
    case "SUCCEEDED":
      return <StatusBadge tone="positive" label="Finished" />;
    case "REDUCED":
      return (
        <StatusBadge tone="neutral">
          <Clock size={14} /> Finished early
        </StatusBadge>
      );
    case "FAILED":
      return <StatusBadge tone="risk" label="Failed" />;
    case "CANCELLED":
      return <Cancelled />;
    default:
      return <Unknown />;
  }
}

export function ReportStatusBadge({ status }: { status: ResearchReportStatus }) {
  switch (status) {
    case "RUNNING":
      return <Working label="Researching" />;
    case "SUCCEEDED":
      return <StatusBadge tone="positive" label="Finished" />;
    case "REDUCED":
      return <StatusBadge tone="caution" label="Finished with gaps" />;
    case "FAILED":
      return <StatusBadge tone="risk" label="Failed" />;
    case "CANCELLED":
      return <Cancelled />;
    default:
      return <Unknown />;
  }
}

/** A web section that finished its searches and recorded no finding. */
export function foundNothing(section: ResearchSection): boolean {
  return !section.hidden && section.key !== "brief" && section.status === "DONE" && section.findings.length === 0;
}

export function SectionStatusBadge({ section }: { section: ResearchSection }) {
  if (section.hidden) {
    return (
      <StatusBadge tone="neutral">
        <Lock size={14} /> Hidden
      </StatusBadge>
    );
  }
  if (foundNothing(section)) {
    return (
      <StatusBadge tone="neutral">
        <Search size={14} /> Searched, found nothing
      </StatusBadge>
    );
  }
  switch (section.status) {
    case "WAITING":
      return <StatusBadge tone="caution" label="Waiting" />;
    case "RUNNING":
      return <Working label={section.key === "brief" ? "Writing" : "Researching"} />;
    case "DONE":
      return <StatusBadge tone="positive" label="Done" />;
    case "PARTIAL":
      return <StatusBadge tone="caution" label="Partly done" />;
    case "FAILED":
      return <StatusBadge tone="risk" label="Failed" />;
    case "CANCELLED":
      return <Cancelled />;
    case "SKIPPED":
      return <StatusBadge tone="neutral" label="Skipped" />;
    default:
      return <Unknown />;
  }
}

export function startedLine(report: { trigger: ResearchTrigger; started_by_name: string }): string {
  const who = report.started_by_name || "someone whose name is not available";
  if (report.trigger === "COMPANY_CREATED") return `Started automatically when ${who} added this company`;
  if (report.trigger === "CAPTURE") return `Started automatically when ${who} saved a lead for this company`;
  return `Started by ${who}`;
}

/** Micro US dollars as "US$1.25". A very small cost is not rounded down to nothing. */
export function usd(micro: number): string {
  const v = (Number.isFinite(micro) ? micro : 0) / 1_000_000;
  if (v > 0 && v < 0.01) return "under US$0.01";
  return `US$${v.toFixed(2)}`;
}

export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
