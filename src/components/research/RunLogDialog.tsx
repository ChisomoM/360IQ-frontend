// "How this was researched": the steps behind one section of a report. Titles come from
// outside 360IQ and are rendered as plain text.

import { useCallback, useEffect, useRef, useState } from "react";
import { Building2, FileText, Globe, Lock, PenLine, Search, Sparkles } from "@/components/icons";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErrorBanner, fmtTime } from "@/components/captures/parts";
import { SectionBody } from "@/components/shared/SectionBody";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { getResearchRun } from "@/lib/api/research";
import { errorStatus, errorText } from "@/lib/api/proposals";
import type { ResearchRunLog, ResearchStep, ResearchStepKind } from "@/types/research";
import { SourceItem } from "./SourceItem";
import { RunStatusBadge, isActiveRun } from "./parts";
import { usePolling } from "./usePolling";

const KIND: Record<ResearchStepKind, { label: string; Icon: typeof Globe }> = {
  SEARCH: { label: "Web search", Icon: Search },
  FETCH: { label: "Web page", Icon: Globe },
  RECORD: { label: "360IQ record", Icon: Building2 },
  DOCUMENT: { label: "Document", Icon: FileText },
  PROPOSAL: { label: "Suggestion", Icon: Sparkles },
  NOTE: { label: "Note", Icon: PenLine },
};

function Step({ step }: { step: ResearchStep }) {
  if (step.hidden) {
    return (
      <li className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-md bg-field p-3">
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-text-secondary">
          <Lock size={16} /> Hidden from you
        </span>
        <span className="font-mono text-xs text-text-muted">{fmtTime(step.at)}</span>
      </li>
    );
  }
  const { label, Icon } = KIND[step.kind] ?? { label: "Step", Icon: PenLine };
  return (
    <li className={`min-w-0 space-y-2 rounded-md border p-3 ${step.is_error ? "border-risk" : "border-line"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-secondary">
            <Icon size={16} /> {label}
          </span>
          {step.is_error && <StatusBadge tone="risk" label="Error" />}
        </span>
        <span className="font-mono text-xs text-text-muted">{fmtTime(step.at)}</span>
      </div>
      <p className="text-sm font-semibold text-text-primary [overflow-wrap:anywhere]">{step.title}</p>
      {step.detail && <p className="whitespace-pre-wrap text-sm text-text-secondary [overflow-wrap:anywhere]">{step.detail}</p>}
      {step.sources.length > 0 && (
        <ul className="min-w-0 space-y-2 border-t border-line pt-2" aria-label="Sources">
          {step.sources.map((s, i) => (
            <SourceItem key={i} source={s} />
          ))}
        </ul>
      )}
    </li>
  );
}

function RunLog({ runId }: { runId: string }) {
  const [log, setLog] = useState<ResearchRunLog | null>(null);
  const [error, setError] = useState<string | null>(null);
  // only the newest request may change the log, and nothing changes once it is closed
  const latest = useRef(0);

  const load = useCallback(async () => {
    const mine = ++latest.current;
    try {
      const r = await getResearchRun(runId);
      if (mine !== latest.current) return;
      setLog(r);
      setError(null);
    } catch (e) {
      if (mine !== latest.current) return;
      // a refused or missing run is no longer shown
      const status = errorStatus(e);
      if (status === 403 || status === 404) setLog(null);
      setError(errorText(e, "Could not load the research steps."));
    }
  }, [runId]);

  useEffect(() => {
    void load();
    return () => {
      latest.current++;
    };
  }, [load]);

  usePolling(log !== null && isActiveRun(log.run), load);

  return (
    <SectionBody loading={!log && !error} error={!log ? (error ?? undefined) : undefined} onRetry={() => void load()}>
      {log && (
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <RunStatusBadge status={log.run.status} />
            <span className="font-mono text-xs text-text-muted">{fmtTime(log.run.created_at)}</span>
          </div>
          {error && <ErrorBanner tone="caution">Could not refresh. These are the steps as last loaded. {error}</ErrorBanner>}
          {log.steps.length === 0 ? (
            <p className="text-sm text-text-muted">{isActiveRun(log.run) ? "No steps yet. They appear here as research works." : "No steps were recorded."}</p>
          ) : (
            <ol className="min-w-0 space-y-3">
              {log.steps.map((s) => (
                <Step key={s.seq} step={s} />
              ))}
            </ol>
          )}
        </div>
      )}
    </SectionBody>
  );
}

export function RunLogDialog({ runId, onClose }: { runId: string | null; onClose: () => void }) {
  return (
    <Dialog open={runId !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] w-[calc(100%-1rem)] max-w-2xl overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>How this was researched</DialogTitle>
          <DialogDescription>The searches, pages and records this research used, in order.</DialogDescription>
        </DialogHeader>
        {runId && <RunLog key={runId} runId={runId} />}
      </DialogContent>
    </Dialog>
  );
}
