// The Research tab of a company: the research report, starting new research, and deciding on
// what it suggests.

import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Inbox as InboxIcon, Lock, Search } from "@/components/icons";
import { ErrorBanner } from "@/components/captures/parts";
import { EmptyState } from "@/components/shared/EmptyState";
import { SectionBody } from "@/components/shared/SectionBody";
import { SectionCard } from "@/components/shared/SectionCard";
import { TableSkeleton } from "@/components/shared/TableSkeleton";
import { errorStatus, errorText, listProposals } from "@/lib/api/proposals";
import { getResearchOverview } from "@/lib/api/research";
import type { Company } from "@/types/profile";
import type { Proposal } from "@/types/proposal";
import type { ResearchOverview, ResearchReport } from "@/types/research";
import { AboutBusinessCard } from "./AboutBusinessCard";
import { OlderReport } from "./OlderReport";
import { ReportHistory } from "./ReportHistory";
import { ReportView } from "./ReportView";
import { RunLogDialog } from "./RunLogDialog";
import { StartResearchCard } from "./StartResearchCard";
import { SuggestionCard } from "./SuggestionCard";
import { count } from "./parts";
import { usePolling } from "./usePolling";

const PAGE_SIZE = 100;
/** The most older reports the server lists. */
const MAX_HISTORY = 10;

interface Suggestions {
  items: Proposal[];
  total: number;
}

interface Props {
  company: Company;
  /** the viewer may use the review endpoints (documents.read) */
  canReview: boolean;
  /** an approval may have changed the company */
  onApproved: () => void;
}

/** Give this a key of the company id, so nothing carries over from one company to another. */
export function ResearchTab({ company, canReview, onApproved }: Props) {
  const companyId = company.id;
  const [overview, setOverview] = useState<ResearchOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<Suggestions | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [logRun, setLogRun] = useState<string | null>(null);
  /** an older report shown in place of the newest one */
  const [openedId, setOpenedId] = useState<string | null>(null);
  const reportTop = useRef<HTMLDivElement>(null);
  // only the newest request may change the tab, and nothing changes once it is closed
  const latest = useRef(0);
  // cards someone is working in: they stay even when the list no longer returns them
  const held = useRef(new Set<string>());

  const load = useCallback(async () => {
    const mine = ++latest.current;
    try {
      const next = await getResearchOverview(companyId);
      if (mine !== latest.current) return;
      setOverview(next);
      setError(null);
    } catch (e) {
      if (mine !== latest.current) return;
      const status = errorStatus(e);
      if (status === 403 || status === 404) setOverview(null);
      setError(errorText(e, "Could not load research for this company."));
      return;
    }
    if (!canReview) return;
    // asked after the overview, so the list has everything a report that just ended made
    try {
      const r = await listProposals({ status: "PROPOSED", feature: "research", subject_kind: "ACCOUNT", subject_id: companyId, limit: PAGE_SIZE });
      if (mine !== latest.current) return;
      setSuggestions((before) => {
        const items = [...r.items];
        before?.items.forEach((p, i) => {
          if (held.current.has(p.id) && !items.some((x) => x.id === p.id)) items.splice(Math.min(i, items.length), 0, p);
        });
        return { items, total: r.total };
      });
      setForbidden(false);
      setListError(null);
    } catch (e) {
      if (mine !== latest.current) return;
      if (errorStatus(e) === 403) setForbidden(true);
      else setListError(errorText(e, "Could not load the suggestions."));
    }
  }, [companyId, canReview]);

  useEffect(() => {
    void load();
    return () => {
      latest.current++;
    };
  }, [load]);

  const active = overview?.report?.status === "RUNNING";
  usePolling(active, load);

  const onHold = useCallback((id: string, hold: boolean) => {
    if (hold) held.current.add(id);
    else held.current.delete(id);
  }, []);

  const remove = (id: string) => {
    held.current.delete(id);
    setSuggestions((s) => (s ? { items: s.items.filter((p) => p.id !== id), total: Math.max(0, s.total - 1) } : s));
    void load();
  };

  /** Shows the newest report as the server just returned it, without waiting for the next load. */
  const showReport = (report: ResearchReport) => {
    setOverview((o) => {
      if (!o) return o;
      if (o.report?.id === report.id) return { ...o, report };
      // research that was just started
      const history = o.report ? [o.report, ...o.history].slice(0, MAX_HISTORY) : o.history;
      return { ...o, report, history, can_start: false, start_blocked_reason: "Research is already running for this company." };
    });
    void load();
  };

  /** Switches between the newest report and an older one, and brings its top into view. */
  const openReport = (id: string | null) => {
    setOpenedId(id);
    reportTop.current?.scrollIntoView({ block: "start" });
    reportTop.current?.focus({ preventScroll: true });
  };

  if (!overview) {
    return (
      <SectionCard padded={false}>
        <SectionBody loading={!error} error={error ?? undefined} onRetry={() => void load()}>
          {null}
        </SectionBody>
      </SectionCard>
    );
  }

  const newest = overview.report;
  const older = openedId !== newest?.id ? openedId : null;
  const noAccess = !canReview || forbidden;

  return (
    <div className="flex min-w-0 flex-col gap-5">
      {error && (
        <ErrorBanner tone="caution">
          Could not refresh. This is the last known state. {error}{" "}
          <button type="button" className="min-h-10 font-semibold underline" onClick={() => void load()}>
            Try again
          </button>
        </ErrorBanner>
      )}

      <div ref={reportTop} tabIndex={-1} aria-label="Research report" role="region" className="min-w-0">
        {older ? (
          <OlderReport key={older} reportId={older} onBack={() => openReport(null)} onChanged={() => void load()} onShowLog={setLogRun} />
        ) : newest ? (
          <ReportView key={newest.id} report={newest} title="Latest research report" onChanged={showReport} onRefused={() => void load()} onShowLog={setLogRun} />
        ) : (
          <SectionCard padded={false}>
            <EmptyState icon={<Search size={24} />} title="Not researched yet" description={`There is no research report for ${company.name}.`} />
          </SectionCard>
        )}
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1.35fr_1fr]">
        <div className="min-w-0">
          <SectionCard title={!noAccess && suggestions ? `Suggestions to review (${suggestions.total})` : "Suggestions to review"} padded={false}>
            {noAccess ? (
              <EmptyState
                icon={<Lock size={24} />}
                title="You cannot review suggestions"
                description="Reviewing AI suggestions needs access to documents. Ask an administrator if you need this."
              />
            ) : (
              <SectionBody
                loading={!suggestions && !listError}
                skeleton={<TableSkeleton rows={3} columns={2} />}
                error={!suggestions ? (listError ?? undefined) : undefined}
                onRetry={() => void load()}
                isEmpty={suggestions?.items.length === 0}
                empty={
                  <EmptyState
                    icon={<InboxIcon size={24} />}
                    title={active ? "No suggestions yet" : "Nothing waiting for review"}
                    description={
                      active
                        ? "Suggestions appear here while research is still running."
                        : "Research suggestions about this company appear here. You only see the kinds you are allowed to review."
                    }
                  />
                }
              >
                {listError && (
                  <div className="px-4 pb-3 sm:px-6">
                    <ErrorBanner tone="caution">Could not refresh the suggestions. {listError}</ErrorBanner>
                  </div>
                )}
                <ul className="divide-y divide-line border-t border-line">
                  {suggestions?.items.map((p) => (
                    <SuggestionCard
                      key={p.id}
                      proposal={p}
                      company={company}
                      onHold={onHold}
                      onApproved={(id) => {
                        remove(id);
                        onApproved();
                      }}
                      onRemoved={remove}
                    />
                  ))}
                </ul>
                {suggestions && suggestions.total > suggestions.items.length && (
                  <p className="border-t border-line px-4 py-3 text-sm text-text-secondary sm:px-6">
                    Showing {suggestions.items.length} of {count(suggestions.total, "suggestion")}. Decide some to see more, or open{" "}
                    <Link to="/admin/proposals" className="font-semibold text-signal-text hover:underline">
                      AI suggestions
                    </Link>
                    .
                  </p>
                )}
              </SectionBody>
            )}
          </SectionCard>
        </div>

        <div className="grid min-w-0 gap-5">
          <StartResearchCard
            companyId={companyId}
            overview={overview}
            onStarted={(report) => {
              toast.success("Research started.");
              showReport(report);
              openReport(null);
            }}
            onRefused={() => void load()}
          />
          <AboutBusinessCard />
          {overview.history.length > 0 && <ReportHistory history={overview.history} openedId={older} onOpen={openReport} />}
        </div>
      </div>

      <RunLogDialog runId={logRun} onClose={() => setLogRun(null)} />
    </div>
  );
}
