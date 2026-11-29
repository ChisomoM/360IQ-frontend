// The parts of a review that the review page and the research tab both show.

import { CheckCircle2, ChevronDown, Loader2, Pencil, Save, Sparkles, Trash2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { AiBadge } from "@/components/captures/parts";
import type { Company } from "@/types/profile";
import type { Proposal } from "@/types/proposal";
import { ApprovalNoteDialog } from "./ApprovalNoteDialog";
import { ContentEditor } from "./ContentEditor";
import { ContentView } from "./ContentView";
import { readEditor, startEditor } from "./contentEdit";
import { DenyDialog } from "./DenyDialog";
import { finalContent, hasEdit } from "./labels";
import { PROPOSAL_RENDERERS } from "./renderers";
import type { Review } from "./useReview";

function Content({ type, value, company }: { type: string; value: unknown; company?: Company | null }) {
  const View = PROPOSAL_RENDERERS.get(type)?.View;
  return View ? <View content={value} company={company} /> : <ContentView value={value} />;
}

/** What is suggested (or the editor), with the AI's first version below an edit. */
export function SuggestionBody({ view, review, company }: { view: Proposal; review: Review; company?: Company | null }) {
  const { editor, setEditor, busy } = review;
  const waiting = view.status === "PROPOSED";
  const edited = hasEdit(view);
  // the company's values today only help while the decision is still open
  const current = waiting ? company : undefined;
  const renderer = PROPOSAL_RENDERERS.get(view.type);
  const typed = editor ? readEditor(editor) : null;

  return (
    <>
      {waiting && editor !== null ? (
        <div className="space-y-3">
          {renderer?.EditingContext && <renderer.EditingContext content={typed?.ok ? typed.value : finalContent(view)} company={current} />}
          <ContentEditor state={editor} onChange={setEditor} disabled={busy !== ""} hints={renderer?.editor} />
          {edited && (
            <Button type="button" variant="ghost" size="sm" className="h-10 sm:h-8" onClick={() => setEditor(startEditor(view.content))} disabled={busy !== ""}>
              <Sparkles /> Start again from the AI version
            </Button>
          )}
        </div>
      ) : (
        <Content type={view.type} value={finalContent(view)} company={current} />
      )}
      {edited && (
        <details className="group mt-4 border-t border-line pt-2">
          <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-text-primary">
            <span className="flex items-center gap-2">
              What the AI first suggested <AiBadge />
            </span>
            <ChevronDown size={16} className="transition-transform group-open:rotate-180" />
          </summary>
          <div className="pt-2">
            <Content type={view.type} value={view.content} company={current} />
          </div>
        </details>
      )}
    </>
  );
}

/** The hint and the Deny, Edit and Approve buttons (or Cancel and Save while editing). */
export function DecisionActions({ view, review }: { view: Proposal; review: Review }) {
  const { editor, busy } = review;
  const edited = hasEdit(view);
  const warnings = view.warnings.length;
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-text-secondary" aria-live="polite">
        {editor
          ? "Save or cancel your changes before deciding."
          : `${edited ? "Approving applies the edited version." : "Check the evidence before you decide."}${warnings > 0 ? ` ${warnings} warning${warnings === 1 ? "" : "s"} above.` : ""}`}
      </p>
      <div className="flex gap-2">
        {editor ? (
          <>
            <Button type="button" variant="secondary" size="lg" className="flex-1 sm:flex-none" onClick={review.cancelEdit} disabled={busy !== ""}>
              Cancel
            </Button>
            <Button type="button" size="lg" className="flex-1 sm:flex-none" onClick={() => void review.save()} disabled={busy !== "" || !readEditor(editor).ok}>
              {busy === "save" ? <Loader2 className="animate-spin" /> : <Save />} Save changes
            </Button>
          </>
        ) : (
          <>
            <Button type="button" variant="destructive" size="lg" className="flex-1 px-3 sm:flex-none sm:px-5" onClick={() => review.setDenyOpen(true)} disabled={busy !== ""}>
              <Trash2 /> Deny
            </Button>
            <Button type="button" variant="secondary" size="lg" className="flex-1 px-3 sm:flex-none sm:px-5" onClick={review.startEdit} disabled={busy !== ""}>
              <Pencil /> Edit
            </Button>
            <Button type="button" size="lg" className="flex-1 px-3 sm:flex-none sm:px-5" onClick={review.approve} disabled={busy !== ""}>
              {busy === "approve" ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Approve
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

/** The confirmation for a denial, and the note for approvals that need one. */
export function DecisionDialogs({ view, review }: { view: Proposal; review: Review }) {
  const note = PROPOSAL_RENDERERS.get(view.type)?.approvalNote;
  return (
    <>
      <DenyDialog open={review.denyOpen} busy={review.busy === "deny"} onCancel={() => review.setDenyOpen(false)} onConfirm={() => void review.deny()} />
      {note && (
        <ApprovalNoteDialog
          open={review.noteOpen}
          title={note.title}
          description={note.description}
          busy={review.busy === "approve"}
          onCancel={review.closeNote}
          onConfirm={review.approveWithNote}
        />
      )}
    </>
  );
}
