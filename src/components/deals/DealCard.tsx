import { Link } from "react-router-dom";
import { ArrowRightLeft } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { fmtDay } from "@/lib/contracts";
import { daysLabel } from "@/lib/deals";
import { cn } from "@/lib/utils";
import type { Deal } from "@/types/deal";
import { DealFlags, DealStatusBadge } from "./DealStatusBadge";

/** A deal on the board or in a list on a phone: reference and amount in mono, company, days in stage, status. */
export function DealCard({ deal, onMove, className }: { deal: Deal; onMove?: (d: Deal) => void; className?: string }) {
  return (
    <article className={cn("min-w-0 space-y-2 rounded-md border border-line bg-surface-1 p-3 shadow-card", className)}>
      <div className="flex items-start justify-between gap-2">
        <Link to={`/admin/deals/${deal.id}`} className="min-w-0 hover:underline">
          <span className="block font-mono text-xs text-text-muted">{deal.reference}</span>
          <span className="block break-words text-sm font-semibold text-text-primary">{deal.title}</span>
        </Link>
        <DealStatusBadge status={deal.status} />
      </div>
      <p className="truncate text-sm text-text-secondary">{deal.company.name}</p>
      <p className="font-mono text-sm text-text-primary">{deal.amount_display || <span className="font-sans text-text-muted">No value yet</span>}</p>
      <div className="flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
        <span>
          {deal.status === "open" ? `${daysLabel(deal.days_in_stage)} in stage` : deal.close_date ? `Closed ${fmtDay(deal.close_date)}` : ""}
        </span>
        {deal.status === "open" && deal.expected_close_date && <span>· close {fmtDay(deal.expected_close_date)}</span>}
        <DealFlags overdue={deal.next_step_overdue} stuck={deal.stuck} />
      </div>
      {onMove && (
        <Button variant="secondary" size="sm" className="w-full md:hidden" onClick={() => onMove(deal)}>
          <ArrowRightLeft /> Move
        </Button>
      )}
    </article>
  );
}
