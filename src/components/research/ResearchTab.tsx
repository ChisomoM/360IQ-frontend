// The Research tab of a company: start research, follow it, and decide on what it suggests.

import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Inbox as InboxIcon, Loader2, Lock, Search, XCircle } from "@/components/icons";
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
import { ErrorBanner } from "@/components/captures/parts";
import { EmptyState } from "@/components/shared/EmptyState";
import { SectionBody } from "@/components/shared/SectionBody";
import { SectionCard } from "@/components/shared/SectionCard";
import { TableSkeleton } from "@/components/shared/TableSkeleton";
import { errorStatus, errorText, listProposals } from "@/lib/api/proposals";
import { cancelResearchRun, getResearchOverview } from "@/lib/api/research";
import type { Company } from "@/types/profile";
import type { Proposal } from "@/types/proposal";
import type { ResearchOverview, ResearchRun } from "@/types/research";
import { RunLogDialog } from "./RunLogDialog";
import { RunSummary } from "./RunSummary";
import { StartResearchCard } from "./StartResearchCard";
import { SuggestionCard } from "./SuggestionCard";
import { count, isActiveRun } from "./parts";
import { usePolling } from "./usePolling";

const PAGE_SIZE = 100;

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
  const [cancelRun, setCancelRun] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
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
    // asked after the overview, so the list has everything a run that just ended made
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

  const active = Boolean(overview?.runs.some(isActiveRun));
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

  /** Shows a run the server just returned, without waiting for the next load. */
  const showRun = (run: ResearchRun) => {
    setOverview((o) => {
      if (!o) return o;
      const known = o.runs.some((r) => r.id === run.id);
      const runs = known ? o.runs.map((r) => (r.id === run.id ? run : r)) : [run, ...o.runs];
      return known ? { ...o, runs } : { ...o, runs, can_start: false, start_blocked_reason: "Research is already running for this company." };
    });
    void load();
  };

  const cancel = async () => {
    if (!cancelRun) return;
    setCancelling(true);
    try {
      const run = await cancelResearchRun(cancelRun);
      toast.success(isActiveRun(run) ? "Cancelling research." : "Research cancelled.");
      showRun(run);
    } catch (e) {
      toast.error(errorText(e, "Could not cancel this research."));
      void load();
    } finally {
      setCancelling(false);
      setCancelRun(null);
    }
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

  const [newest, ...earlier] = overview.runs;
  const noAccess = !canReview || forbidden;
  const summary = (run: ResearchRun) => <RunSummary run={run} cancelling={cancelling} onShowLog={setLogRun} onCancel={setCancelRun} />;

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

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1.35fr_1fr]">
        <div className="min-w-0 lg:order-2">
          <StartResearchCard
            companyId={companyId}
            overview={overview}
            onStarted={(run) => {
              toast.success("Research started.");
              showRun(run);
            }}
            onRefused={() => void load()}
          />
        </div>

        <div className="grid min-w-0 gap-5">
          <SectionCard title={newest && isActiveRun(newest) ? "Current research" : "Latest research"} padded={Boolean(newest)}>
            {newest ? (
              summary(newest)
            ) : (
              <EmptyState icon={<Search size={24} />} title="Not researched yet" description={`No research has been run for ${company.name}.`} />
            )}
          </SectionCard>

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

          {earlier.length > 0 && (
            <SectionCard title={`Earlier research (${earlier.length})`} padded={false}>
              <ul className="divide-y divide-line border-t border-line">
                {earlier.map((run) => (
                  <li key={run.id} className="min-w-0 px-4 py-4 sm:px-6">
                    {summary(run)}
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}
        </div>
      </div>

      <RunLogDialog runId={logRun} onClose={() => setLogRun(null)} />

      <AlertDialog open={cancelRun !== null} onOpenChange={(o) => !o && !cancelling && setCancelRun(null)}>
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
    </div>
  );
}
