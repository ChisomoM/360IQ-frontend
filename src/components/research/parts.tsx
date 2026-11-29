// Shared building blocks for the ResearchIQ screens. Status is always a word and an icon.

import { Clock, HelpCircle, Loader2, XCircle } from "@/components/icons";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { ResearchRun, ResearchRunStatus } from "@/types/research";

const ACTIVE: ReadonlySet<ResearchRunStatus> = new Set<ResearchRunStatus>(["QUEUED", "RUNNING", "WAITING"]);

export function isActiveRun(run: Pick<ResearchRun, "status">): boolean {
  return ACTIVE.has(run.status);
}

export function RunStatusBadge({ status }: { status: ResearchRunStatus }) {
  switch (status) {
    case "QUEUED":
      return <StatusBadge tone="caution" label="Waiting to start" />;
    case "RUNNING":
      return (
        <StatusBadge tone="neutral">
          <Loader2 size={14} className="animate-spin" /> Researching
        </StatusBadge>
      );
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
      return (
        <StatusBadge tone="neutral">
          <XCircle size={14} /> Cancelled
        </StatusBadge>
      );
    default:
      return (
        <StatusBadge tone="neutral">
          <HelpCircle size={14} /> Unknown
        </StatusBadge>
      );
  }
}

/** Micro US dollars as "US$1.25". A very small cost is not rounded down to nothing. */
export function usd(micro: number): string {
  const v = (Number.isFinite(micro) ? micro : 0) / 1_000_000;
  if (v > 0 && v < 0.01) return "under US$0.01";
  return `US$${v.toFixed(2)}`;
}

export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
