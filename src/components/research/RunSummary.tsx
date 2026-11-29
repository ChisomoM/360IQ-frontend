import { History, XCircle } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { fmtTime } from "@/components/captures/parts";
import type { ResearchRun } from "@/types/research";
import { RunStatusBadge, isActiveRun, usd } from "./parts";

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="min-w-0 rounded-md bg-field px-3 py-2">
      <dt className="text-xs text-text-muted">{label}</dt>
      <dd className="font-mono text-sm font-semibold text-text-primary [overflow-wrap:anywhere]">{value}</dd>
    </div>
  );
}

function startedLine(run: ResearchRun): string {
  const who = run.started_by_name || "someone whose name is not available";
  return run.trigger === "COMPANY_CREATED" ? `Started automatically when ${who} added this company` : `Started by ${who}`;
}

/** One research run: its state, what it has done so far and what can be done with it. */
export function RunSummary({
  run,
  cancelling,
  onShowLog,
  onCancel,
}: {
  run: ResearchRun;
  cancelling: boolean;
  onShowLog: (id: string) => void;
  onCancel: (id: string) => void;
}) {
  const active = isActiveRun(run);
  return (
    <div className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span role="status">
          <RunStatusBadge status={run.status} />
        </span>
        <span className="font-mono text-xs text-text-muted">{fmtTime(run.created_at)}</span>
      </div>
      {run.message && <p className="text-sm text-text-primary [overflow-wrap:anywhere]">{run.message}</p>}
      {active && (
        <>
          <p className="text-sm text-text-secondary">This updates every few seconds. You can leave this page: research carries on.</p>
          <div className="skeleton h-1.5 w-full rounded-pill" aria-hidden="true" />
        </>
      )}
      <div className="space-y-1 text-xs text-text-secondary [overflow-wrap:anywhere]">
        <p>{startedLine(run)}</p>
        {run.reason && <p>Reason: {run.reason}</p>}
        {run.focus && <p>Focus: {run.focus}</p>}
        {run.finished_at && <p>Ended {fmtTime(run.finished_at)}</p>}
      </div>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Searches" value={run.searches} />
        <Stat label="Pages read" value={run.fetches} />
        <Stat label="Suggestions made" value={run.proposal_count} />
        <Stat label={active ? "Spent so far" : "Spent"} value={usd(run.cost_micro_usd)} />
      </dl>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="button" variant="secondary" onClick={() => onShowLog(run.id)}>
          <History /> How this was found
        </Button>
        {active && run.can_cancel && (
          <Button type="button" variant="destructive" onClick={() => onCancel(run.id)} disabled={cancelling}>
            <XCircle /> Cancel research
          </Button>
        )}
      </div>
    </div>
  );
}
