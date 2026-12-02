import { History } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { fmtTime } from "@/components/captures/parts";
import { SectionCard } from "@/components/shared/SectionCard";
import type { ResearchReportSummary } from "@/types/research";
import { ReportStatusBadge, startedLine, usd } from "./parts";

/** The older reports of a company. */
export function ReportHistory({
  history,
  openedId,
  onOpen,
}: {
  history: ResearchReportSummary[];
  openedId: string | null;
  onOpen: (reportId: string) => void;
}) {
  return (
    <SectionCard title={`Earlier research (${history.length})`} padded={false}>
      <ul className="divide-y divide-line border-t border-line">
        {history.map((r) => (
          <li key={r.id} className="min-w-0 space-y-2 px-4 py-4 sm:px-6">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <ReportStatusBadge status={r.status} />
              <span className="font-mono text-xs text-text-muted">{fmtTime(r.created_at)}</span>
            </div>
            <div className="space-y-1 text-xs text-text-secondary [overflow-wrap:anywhere]">
              <p>{startedLine(r)}</p>
              {r.reason && <p>Reason: {r.reason}</p>}
              <p>
                Cost: <span className="font-mono">{usd(r.cost_micro_usd)}</span>
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-10 sm:h-8"
              aria-current={r.id === openedId ? "true" : undefined}
              disabled={r.id === openedId}
              onClick={() => onOpen(r.id)}
            >
              <History /> {r.id === openedId ? "Shown above" : "Open report"}
              <span className="sr-only"> from {fmtTime(r.created_at)}</span>
            </Button>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
