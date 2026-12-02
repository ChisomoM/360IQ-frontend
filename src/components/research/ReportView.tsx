import type { ResearchReport } from "@/types/research";
import { ReportHeader } from "./ReportHeader";
import { ReportSection } from "./ReportSection";

/** A whole report: the header, then the sections in the order the server gives them. Key it by report id. */
export function ReportView({
  report,
  title,
  onChanged,
  onRefused,
  onShowLog,
}: {
  report: ResearchReport;
  title: string;
  onChanged: (report: ResearchReport) => void;
  onRefused: () => void;
  onShowLog: (runId: string) => void;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <ReportHeader report={report} title={title} onChanged={onChanged} onRefused={onRefused} />
      {report.sections.map((s) => (
        <ReportSection key={s.key} section={s} onShowLog={onShowLog} />
      ))}
    </div>
  );
}
