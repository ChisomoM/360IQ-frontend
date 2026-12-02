// The top of a report: its state, who started it, what it cost and, while allowed, cancel.

import { useState } from "react";
import { toast } from "sonner";
import { Loader2, XCircle } from "@/components/icons";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { AiBadge, fmtTime } from "@/components/captures/parts";
import { SectionCard } from "@/components/shared/SectionCard";
import { errorText } from "@/lib/api/proposals";
import { cancelResearchReport } from "@/lib/api/research";
import type { ResearchReport } from "@/types/research";
import { ReportStatusBadge, startedLine, usd } from "./parts";

export function ReportHeader({
  report,
  title,
  onChanged,
  onRefused,
}: {
  report: ResearchReport;
  title: string;
  /** the server returned the report after a cancel */
  onChanged: (report: ResearchReport) => void;
  /** the server said no: the report may have changed */
  onRefused: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const active = report.status === "RUNNING";

  const cancel = async () => {
    setCancelling(true);
    try {
      const next = await cancelResearchReport(report.id);
      toast.success(next.status === "RUNNING" ? "Cancelling research." : "Research cancelled.");
      onChanged(next);
    } catch (e) {
      toast.error(errorText(e, "Could not cancel this research."));
      onRefused();
    } finally {
      setCancelling(false);
      setConfirming(false);
    }
  };

  return (
    <SectionCard title={title} actions={<AiBadge />}>
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span role="status">
            <ReportStatusBadge status={report.status} />
          </span>
          <span className="font-mono text-xs text-text-muted">{fmtTime(report.created_at)}</span>
        </div>
        {report.message && <p className="text-sm text-text-primary [overflow-wrap:anywhere]">{report.message}</p>}
        {active && (
          <>
            <p className="text-sm text-text-secondary">This updates every few seconds. You can leave this page: research carries on.</p>
            <div className="skeleton h-1.5 w-full rounded-pill" aria-hidden="true" />
          </>
        )}
        <div className="space-y-1 text-xs text-text-secondary [overflow-wrap:anywhere]">
          <p>{startedLine(report)}</p>
          {report.reason && <p>Reason: {report.reason}</p>}
          {report.focus && <p>Focus: {report.focus}</p>}
          {report.finished_at && <p>Ended {fmtTime(report.finished_at)}</p>}
          <p>
            {active ? "Spent so far" : "Cost"}: <span className="font-mono font-semibold text-text-primary">{usd(report.cost_micro_usd)}</span>
          </p>
        </div>
        <p className="text-xs text-text-muted">The report is written by AI. Check the sources before you rely on it.</p>
        {report.can_cancel && (
          <Button type="button" variant="destructive" className="w-full sm:w-auto" onClick={() => setConfirming(true)} disabled={cancelling}>
            <XCircle /> Cancel research
          </Button>
        )}
      </div>

      <AlertDialog open={confirming && report.can_cancel} onOpenChange={(o) => !o && !cancelling && setConfirming(false)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this research?</AlertDialogTitle>
            <AlertDialogDescription>The research stops and cannot be resumed. Money already spent still counts toward the limit.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancelling}>Keep running</AlertDialogCancel>
            <Button type="button" variant="destructive" onClick={() => void cancel()} disabled={cancelling}>
              {cancelling ? <Loader2 className="animate-spin" /> : <XCircle />} Cancel research
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SectionCard>
  );
}
