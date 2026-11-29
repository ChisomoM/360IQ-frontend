import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, History, Inbox as InboxIcon, Sparkles } from "@/components/icons";
import { PageTransition } from "@/components/PageTransition";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionBody } from "@/components/shared/SectionBody";
import { SectionCard } from "@/components/shared/SectionCard";
import { ErrorBanner, fmtTime } from "@/components/captures/parts";
import { EvidenceList } from "@/components/proposals/EvidenceList";
import { ConfidencePanel, ForbiddenState, ProposalStatusBadge, WarningList } from "@/components/proposals/parts";
import { DecisionActions, DecisionDialogs, SuggestionBody } from "@/components/proposals/ReviewParts";
import { useReview } from "@/components/proposals/useReview";
import { aboutLabel, fieldLabel, hasEdit, typeLabel } from "@/components/proposals/labels";
import { PROPOSAL_RENDERERS } from "@/components/proposals/renderers";
import { errorStatus, errorText, getProposal } from "@/lib/api/proposals";
import { getCompany } from "@/lib/api/profiles";
import type { Company } from "@/types/profile";
import type { Proposal } from "@/types/proposal";

type Blocked = { kind: "forbidden" | "missing" } | { kind: "error"; message: string };

const INBOX = "/admin/proposals";

/**
 * The company behind a waiting suggestion that changes a company field, to show its value
 * today. Null when it is not needed or cannot be read: the review works without it.
 */
function useSubjectCompany(view: Proposal | null): Company | null {
  const needed = view && PROPOSAL_RENDERERS.get(view.type)?.needsCompany && view.subject_kind === "ACCOUNT" && view.status === "PROPOSED";
  const id = needed ? view.subject_id : null;
  const [company, setCompany] = useState<Company | null>(null);
  useEffect(() => {
    if (!id) return;
    let alive = true;
    getCompany(encodeURIComponent(id))
      .then((c) => alive && setCompany(c))
      .catch(() => alive && setCompany(null));
    return () => {
      alive = false;
    };
  }, [id]);
  return company && company.id === id ? company : null;
}

function ReviewOne({ id }: { id: string }) {
  const navigate = useNavigate();
  const [view, setView] = useState<Proposal | null>(null);
  const [blocked, setBlocked] = useState<Blocked | null>(null);
  const company = useSubjectCompany(view);
  const review = useReview({
    id,
    view,
    setView,
    onMissing: () => setBlocked({ kind: "missing" }),
    onDenied: () => navigate(INBOX, { replace: true }),
  });
  const { editor, notice, readOnly } = review;

  const load = useCallback(async () => {
    setBlocked(null);
    try {
      setView(await getProposal(id));
    } catch (e) {
      const status = errorStatus(e);
      if (status === 403) setBlocked({ kind: "forbidden" });
      else if (status === 404) setBlocked({ kind: "missing" });
      else setBlocked({ kind: "error", message: errorText(e, "Could not load this suggestion.") });
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const crumb = (
    <Link to={INBOX} className="inline-flex items-center gap-1 font-medium text-signal-text hover:underline">
      <ArrowLeft size={14} /> AI suggestions
    </Link>
  );

  if (blocked || !view) {
    return (
      <PageTransition>
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
          <PageHeader crumb={crumb} title="Review suggestion" />
          <SectionCard padded={false}>
            {blocked?.kind === "forbidden" ? (
              <ForbiddenState />
            ) : blocked?.kind === "missing" ? (
              <EmptyState
                icon={<InboxIcon size={24} />}
                title="This suggestion is not available"
                description="It may have been denied and deleted, or you may not have access to it."
                action={{ label: "Back to suggestions", onAction: () => navigate(INBOX) }}
              />
            ) : (
              <SectionBody loading={!blocked} error={blocked?.kind === "error" ? blocked.message : undefined} onRetry={() => void load()}>
                {null}
              </SectionBody>
            )}
          </SectionCard>
        </div>
      </PageTransition>
    );
  }

  const waiting = view.status === "PROPOSED";
  const edited = hasEdit(view);
  const editing = waiting && editor !== null;
  const warnings = view.warnings.length;

  return (
    <PageTransition>
      <div className="mx-auto flex w-full min-w-0 max-w-3xl flex-col gap-5 pb-4">
        <div className="space-y-3">
          <PageHeader crumb={crumb} title={typeLabel(view.type)} />
          <p className="text-base text-text-primary [overflow-wrap:anywhere]">{view.summary}</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-secondary">
            <ProposalStatusBadge status={view.status} />
            <span className="font-mono text-xs">{fmtTime(view.created_at)}</span>
            {view.feature && <span className="[overflow-wrap:anywhere]">From: {fieldLabel(view.feature)}</span>}
            {view.subject_kind && <span className="[overflow-wrap:anywhere]">About: {aboutLabel(view)}</span>}
            {view.subject_kind === "DOCUMENT" && view.subject_id && (
              <Link
                to={`/admin/documents/${encodeURIComponent(view.subject_id)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-10 items-center font-semibold text-signal-text hover:underline"
              >
                Open document<span className="sr-only"> (opens in a new tab)</span>
              </Link>
            )}
          </div>
        </div>

        {notice && <ErrorBanner tone={notice.tone}>{notice.text}</ErrorBanner>}

        {view.status === "APPROVED" && (
          <div className="flex items-start gap-2 rounded-md bg-positive-tint px-4 py-3 text-sm text-positive" role="status">
            <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <p>
                This suggestion was approved{view.decided_at ? ` on ${fmtTime(view.decided_at)}` : ""}
                {edited ? ", with edits" : ""}. No further action is needed.
              </p>
              {view.reason && <p>Note: {view.reason}</p>}
            </div>
          </div>
        )}
        {view.status === "SUPERSEDED" && (
          <div className="flex items-start gap-2 rounded-md bg-field px-4 py-3 text-sm text-text-secondary" role="status">
            <History size={16} className="mt-0.5 shrink-0" />
            <p>This copy was replaced because the same suggestion was already approved. No further action is needed.</p>
          </div>
        )}

        <SectionCard
          tone={edited || editing ? "default" : "ai"}
          eyebrow={
            !edited && (
              <span className="flex items-center gap-1.5 text-signal-text">
                <Sparkles size={16} /> Written by AI
              </span>
            )
          }
          title={editing ? "Edit the suggestion" : edited ? "Edited version" : "What is suggested"}
        >
          <SuggestionBody view={view} review={review} company={company} />
        </SectionCard>

        {/* order matters: the evidence comes before the AI's confidence */}
        <SectionCard title={`Evidence (${view.evidence.length})`}>
          <EvidenceList evidence={view.evidence} />
        </SectionCard>

        {warnings > 0 && (
          <SectionCard title={`Warnings (${warnings})`}>
            <WarningList warnings={view.warnings} />
          </SectionCard>
        )}

        <SectionCard title="AI confidence">
          <ConfidencePanel band={view.band} reason={view.confidence_reason} model={view.model} />
        </SectionCard>

        {waiting && !readOnly && (
          <div className="sticky bottom-0 z-20 rounded-lg border border-line bg-surface-1 px-4 py-3 shadow-raised">
            <DecisionActions view={view} review={review} />
          </div>
        )}

        <DecisionDialogs view={view} review={review} />
      </div>
    </PageTransition>
  );
}

/** Review one AI suggestion: what it says, then the evidence, then the AI's confidence. */
export function ProposalReview() {
  const { id = "" } = useParams<{ id: string }>();
  // keyed so that nothing typed or loaded for one suggestion carries over to another
  return <ReviewOne key={id} id={id} />;
}
