// One section of a report: its state, what it found and how it was researched.

import { ChevronDown, History, Lock } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { SectionCard } from "@/components/shared/SectionCard";
import type { ResearchSection } from "@/types/research";
import { BriefView } from "./BriefView";
import { FindingItem } from "./FindingItem";
import { SectionStatusBadge, count, foundNothing } from "./parts";

/** What to say while there is nothing else to show. Empty when the section speaks for itself. */
function emptyText(section: ResearchSection): string {
  const brief = section.key === "brief";
  switch (section.status) {
    case "WAITING":
      return brief ? "This is written after the other sections have finished." : "This section has not started yet.";
    case "RUNNING":
      return brief ? "The advice is being written." : "Research is working on this section.";
    case "DONE":
      return brief ? "No advice was written." : "";
    default:
      // the server's own message says why a section failed, stopped or was skipped
      if (section.message) return "";
      return brief ? "No advice was written." : "No findings were recorded.";
  }
}

function Searches({ queries }: { queries: string[] }) {
  if (queries.length === 0) return <p className="text-sm text-text-muted">No searches were recorded.</p>;
  return (
    <details className="group min-w-0">
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-text-primary">
        <ChevronDown size={16} className="shrink-0 transition-transform group-open:rotate-180" />
        What was searched ({count(queries.length, "search", "searches")})
      </summary>
      <ul className="list-disc space-y-1 pl-6 pt-1 text-sm text-text-secondary">
        {queries.map((q, i) => (
          <li key={i} className="[overflow-wrap:anywhere]">
            {q}
          </li>
        ))}
      </ul>
    </details>
  );
}

function Body({ section }: { section: ResearchSection }) {
  const brief = section.key === "brief" ? section.brief : null;
  const hasContent = Boolean(brief) || section.findings.length > 0;
  const empty = hasContent ? "" : emptyText(section);

  return (
    <>
      {section.message && <p className="rounded-md bg-field px-3 py-2 text-sm text-text-secondary [overflow-wrap:anywhere]">{section.message}</p>}
      {/* the brief says it all itself, so the closing sentences are not repeated under it */}
      {section.summary && !brief && <p className="max-w-[75ch] whitespace-pre-wrap text-sm text-text-primary [overflow-wrap:anywhere]">{section.summary}</p>}
      {empty && <p className="text-sm text-text-muted">{empty}</p>}
      {section.status === "RUNNING" && <div className="skeleton h-1.5 w-full rounded-pill" aria-hidden="true" />}
      {brief && <BriefView brief={brief} />}
      {section.findings.length > 0 && (
        <ul className="min-w-0 divide-y divide-line border-t border-line pt-4">
          {section.findings.map((f) => (
            <FindingItem key={f.id} finding={f} social={section.key === "social"} />
          ))}
        </ul>
      )}
      {foundNothing(section) && <Searches queries={section.searched} />}
    </>
  );
}

export function ReportSection({ section, onShowLog }: { section: ResearchSection; onShowLog: (runId: string) => void }) {
  return (
    <SectionCard title={section.title} actions={<SectionStatusBadge section={section} />}>
      <div className="min-w-0 space-y-3">
        {section.hidden ? (
          <p className="flex items-start gap-2 text-sm text-text-secondary">
            <Lock size={16} className="mt-0.5 shrink-0" /> You do not have access to this section.
          </p>
        ) : (
          <>
            <Body section={section} />
            {section.run_id && (
              <Button type="button" variant="ghost" size="sm" className="h-10 sm:h-8" onClick={() => onShowLog(section.run_id)}>
                <History /> How this was researched
                <span className="sr-only">: {section.title}</span>
              </Button>
            )}
          </>
        )}
      </div>
    </SectionCard>
  );
}
