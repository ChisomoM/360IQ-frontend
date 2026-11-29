// One research suggestion on the company page, reviewed in place with the same parts as the
// review page: what is suggested, then the evidence, then the AI's confidence.

import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { AlertTriangle, ChevronDown, ChevronUp, FileText, PenLine } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ErrorBanner, fmtTime } from "@/components/captures/parts";
import { EvidenceList } from "@/components/proposals/EvidenceList";
import { ConfidencePanel, ProposalStatusBadge, WarningList } from "@/components/proposals/parts";
import { DecisionActions, DecisionDialogs, SuggestionBody } from "@/components/proposals/ReviewParts";
import { useReview } from "@/components/proposals/useReview";
import { hasEdit, typeLabel } from "@/components/proposals/labels";
import type { Company } from "@/types/profile";
import type { Proposal } from "@/types/proposal";

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="min-w-0 space-y-2">
      <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
      {children}
    </section>
  );
}

export function SuggestionCard({
  proposal,
  company,
  onHold,
  onApproved,
  onRemoved,
}: {
  /** the newest copy from the list */
  proposal: Proposal;
  company: Company;
  /** keeps the card in the list while the reviewer is working in it */
  onHold: (id: string, held: boolean) => void;
  onApproved: (id: string) => void;
  onRemoved: (id: string) => void;
}) {
  const id = proposal.id;
  const [view, setView] = useState<Proposal>(proposal);
  const [open, setOpen] = useState(false);
  const [changed, setChanged] = useState(false);
  const review = useReview({
    id,
    view,
    setView,
    onMissing: () => {
      toast.info("This suggestion is not available any more.");
      onRemoved(id);
    },
    onApproved: () => onApproved(id),
    onDenied: () => onRemoved(id),
  });

  const working = review.editor !== null || review.busy !== "" || review.noteOpen || review.denyOpen;
  // a card that says it was decided elsewhere also stays, so the reviewer can read why
  const held = working || view.status !== "PROPOSED";

  useEffect(() => {
    onHold(id, held);
    return () => onHold(id, false);
  }, [id, held, onHold]);

  // take a newer copy from the list, but never under the reviewer's hands
  useEffect(() => {
    if (working || Date.parse(proposal.updated_at) <= Date.parse(view.updated_at)) return;
    setView(proposal);
    if (open) setChanged(true);
  }, [proposal, view, working, open]);

  const waiting = view.status === "PROPOSED";
  const edited = hasEdit(view);
  const panel = `suggestion-${id}`;

  return (
    <li className="min-w-0">
      <div className="flex min-w-0 flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start sm:px-6">
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="text-xs font-semibold text-text-muted">{typeLabel(view.type)}</p>
          <p className="text-base font-semibold text-text-primary [overflow-wrap:anywhere]">{view.summary}</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-secondary">
            <ProposalStatusBadge status={view.status} />
            <span className="inline-flex items-center gap-1">
              <FileText size={14} /> {count(view.evidence.length, "source item")}
            </span>
            {view.warnings.length > 0 && (
              <span className="inline-flex items-center gap-1 font-semibold text-caution">
                <AlertTriangle size={14} /> {count(view.warnings.length, "warning")}
              </span>
            )}
            {edited && (
              <span className="inline-flex items-center gap-1">
                <PenLine size={14} /> Edited
              </span>
            )}
            <span className="font-mono">{fmtTime(view.created_at)}</span>
          </div>
        </div>
        <Button
          type="button"
          variant="secondary"
          className="w-full sm:w-auto"
          aria-expanded={open}
          aria-controls={panel}
          // closing would hide unsaved changes
          disabled={open && review.editor !== null}
          onClick={() => {
            setOpen((o) => !o);
            setChanged(false);
          }}
        >
          {open ? <ChevronUp /> : <ChevronDown />}
          {open ? "Close" : "Review"}
          <span className="sr-only">: {view.summary}</span>
        </Button>
      </div>

      {open && (
        <div id={panel} className="min-w-0 space-y-5 border-t border-line px-4 py-4 sm:px-6">
          {changed && !review.notice && <ErrorBanner tone="caution">This suggestion changed since you opened it. Check it again.</ErrorBanner>}
          <Part title={review.editor ? "Edit the suggestion" : edited ? "Edited version" : "What is suggested (written by AI)"}>
            <SuggestionBody view={view} review={review} company={company} />
          </Part>
          {/* order matters: the evidence comes before the AI's confidence */}
          <Part title={`Evidence (${view.evidence.length})`}>
            <EvidenceList evidence={view.evidence} />
          </Part>
          {view.warnings.length > 0 && (
            <Part title={`Warnings (${view.warnings.length})`}>
              <WarningList warnings={view.warnings} />
            </Part>
          )}
          <Part title="AI confidence">
            <ConfidencePanel band={view.band} reason={view.confidence_reason} model={view.model} />
          </Part>
          {/* next to the buttons, so a refusal is seen where it was caused */}
          {review.notice && <ErrorBanner tone={review.notice.tone}>{review.notice.text}</ErrorBanner>}
          {waiting && !review.readOnly && (
            <div className="border-t border-line pt-4">
              <DecisionActions view={view} review={review} />
            </div>
          )}
        </div>
      )}

      <DecisionDialogs view={view} review={review} />
    </li>
  );
}
