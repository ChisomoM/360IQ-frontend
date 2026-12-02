// An earlier report, opened from the history.

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ErrorBanner } from "@/components/captures/parts";
import { SectionBody } from "@/components/shared/SectionBody";
import { SectionCard } from "@/components/shared/SectionCard";
import { errorStatus, errorText } from "@/lib/api/proposals";
import { getResearchReport } from "@/lib/api/research";
import type { ResearchReport } from "@/types/research";
import { ReportView } from "./ReportView";
import { usePolling } from "./usePolling";

/** Give this a key of the report id, so nothing carries over from one report to another. */
export function OlderReport({
  reportId,
  onBack,
  onChanged,
  onShowLog,
}: {
  reportId: string;
  onBack: () => void;
  /** a cancel changed this report, so the rest of the tab may have changed too */
  onChanged: () => void;
  onShowLog: (runId: string) => void;
}) {
  const [report, setReport] = useState<ResearchReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  // only the newest request may change the report, and nothing changes once it is closed
  const latest = useRef(0);

  const load = useCallback(async () => {
    const mine = ++latest.current;
    try {
      const next = await getResearchReport(reportId);
      if (mine !== latest.current) return;
      setReport(next);
      setError(null);
    } catch (e) {
      if (mine !== latest.current) return;
      // a refused or missing report is no longer shown
      const status = errorStatus(e);
      if (status === 403 || status === 404) setReport(null);
      setError(errorText(e, "Could not load this report."));
    }
  }, [reportId]);

  useEffect(() => {
    void load();
    return () => {
      latest.current++;
    };
  }, [load]);

  usePolling(report?.status === "RUNNING", load);

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-text-secondary" role="status">
          You are looking at an earlier report.
        </p>
        <Button type="button" variant="secondary" onClick={onBack}>
          <ArrowLeft /> Back to the newest report
        </Button>
      </div>
      {report ? (
        <>
          {error && <ErrorBanner tone="caution">Could not refresh. This is the report as last loaded. {error}</ErrorBanner>}
          <ReportView
            report={report}
            title="Earlier research report"
            onChanged={(next) => {
              latest.current++;
              setReport(next);
              void load();
              onChanged();
            }}
            onRefused={() => void load()}
            onShowLog={onShowLog}
          />
        </>
      ) : (
        <SectionCard padded={false}>
          <SectionBody loading={!error} error={error ?? undefined} onRetry={() => void load()}>
            {null}
          </SectionBody>
        </SectionCard>
      )}
    </div>
  );
}
