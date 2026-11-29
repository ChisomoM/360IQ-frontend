import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle2, ChevronDown, History, Inbox as InboxIcon, Loader2, Pencil, Save, Sparkles, Trash2 } from "@/components/icons";
import { PageTransition } from "@/components/PageTransition";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionBody } from "@/components/shared/SectionBody";
import { SectionCard } from "@/components/shared/SectionCard";
import { AiBadge, ErrorBanner, fmtTime } from "@/components/captures/parts";
import { ContentEditor } from "@/components/proposals/ContentEditor";
import { ContentView } from "@/components/proposals/ContentView";
import { DenyDialog } from "@/components/proposals/DenyDialog";
import { EvidenceList } from "@/components/proposals/EvidenceList";
import { ConfidencePanel, ForbiddenState, ProposalStatusBadge, WarningList } from "@/components/proposals/parts";
import { readEditor, sameJson, startEditor, type EditorState } from "@/components/proposals/contentEdit";
import { fieldLabel, finalContent, hasEdit, subjectLabel, typeLabel } from "@/components/proposals/labels";
import { PROPOSAL_RENDERERS } from "@/components/proposals/renderers";
import { approveProposal, denyProposal, errorStatus, errorText, getProposal, saveProposalEdit } from "@/lib/api/proposals";
import type { Proposal } from "@/types/proposal";

type Blocked = { kind: "forbidden" | "missing" } | { kind: "error"; message: string };
type Notice = { tone: "risk" | "caution"; text: string };

const INBOX = "/admin/proposals";
const DECIDED = "This suggestion has already been decided, so your action was not applied.";

function Content({ type, value }: { type: string; value: unknown }) {
  const View = PROPOSAL_RENDERERS.get(type)?.View;
  return View ? <View content={value} /> : <ContentView value={value} />;
}

function ReviewOne({ id }: { id: string }) {
  const navigate = useNavigate();
  const [view, setView] = useState<Proposal | null>(null);
  const [blocked, setBlocked] = useState<Blocked | null>(null);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [busy, setBusy] = useState<"" | "save" | "approve" | "deny">("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [denyOpen, setDenyOpen] = useState(false);
  const [readOnly, setReadOnly] = useState(false);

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

  /** Handles a refused save, approval or denial. */
  const failed = async (e: unknown, fallback: string) => {
    const status = errorStatus(e);
    if (status === 404) {
      setBlocked({ kind: "missing" });
      return;
    }
    if (status === 403) {
      setReadOnly(true);
      setEditor(null);
    }
    if (status === 409) {
      // 409 covers "already decided" and other conflicts: the current row tells which
      try {
        const fresh = await getProposal(id);
        setView(fresh);
        if (fresh.status !== "PROPOSED") {
          setEditor(null);
          setNotice({ tone: "caution", text: DECIDED });
          return;
        }
      } catch (again) {
        if (errorStatus(again) === 404) {
          setBlocked({ kind: "missing" });
          return;
        }
      }
    }
    setNotice({ tone: "risk", text: errorText(e, fallback) });
  };

  /** True when the suggestion is still waiting and is the same one the reviewer is looking at. */
  const stillCurrent = async (seen: Proposal, changed: string): Promise<boolean> => {
    const fresh = await getProposal(id);
    if (fresh.status !== "PROPOSED") {
      setView(fresh);
      setEditor(null);
      setNotice({ tone: "caution", text: DECIDED });
      return false;
    }
    if (fresh.updated_at !== seen.updated_at) {
      setView(fresh);
      setNotice({ tone: "caution", text: changed });
      return false;
    }
    return true;
  };

  const save = async () => {
    if (!view || !editor) return;
    const read = readEditor(editor);
    if (!read.ok) {
      setNotice({ tone: "risk", text: read.error });
      return;
    }
    if (sameJson(read.value, finalContent(view))) {
      setEditor(null);
      setNotice(null);
      toast.info("No changes to save.");
      return;
    }
    setBusy("save");
    setNotice(null);
    try {
      if (!(await stillCurrent(view, "This suggestion changed while you were editing. Your changes are still here. Check them, then save again."))) return;
      // saving exactly what the AI proposed removes the edit
      const back = sameJson(read.value, view.content);
      setView(await saveProposalEdit(id, back ? null : read.value));
      setEditor(null);
      toast.success(back ? "Your edit was removed." : "Changes saved. They apply when the suggestion is approved.");
    } catch (e) {
      await failed(e, "Could not save your changes.");
    } finally {
      setBusy("");
    }
  };

  const approve = async () => {
    if (!view) return;
    setBusy("approve");
    setNotice(null);
    try {
      if (!(await stillCurrent(view, "This suggestion changed since you opened it. Check it again, then approve."))) return;
      setView(await approveProposal(id));
      toast.success("Suggestion approved.");
    } catch (e) {
      await failed(e, "Could not approve this suggestion.");
    } finally {
      setBusy("");
    }
  };

  const deny = async () => {
    setBusy("deny");
    setNotice(null);
    try {
      await denyProposal(id);
      toast.success("Suggestion denied and deleted.");
      navigate(INBOX, { replace: true });
    } catch (e) {
      setDenyOpen(false);
      await failed(e, "Could not deny this suggestion.");
    } finally {
      setBusy("");
    }
  };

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
            {view.subject_kind && <span>About: {subjectLabel(view.subject_kind)}</span>}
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
          {editing ? (
            <div className="space-y-3">
              <ContentEditor state={editor} onChange={setEditor} disabled={busy !== ""} />
              {edited && (
                <Button type="button" variant="ghost" size="sm" className="h-10 sm:h-8" onClick={() => setEditor(startEditor(view.content))} disabled={busy !== ""}>
                  <Sparkles /> Start again from the AI version
                </Button>
              )}
            </div>
          ) : (
            <Content type={view.type} value={finalContent(view)} />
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
                <Content type={view.type} value={view.content} />
              </div>
            </details>
          )}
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
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-text-secondary" aria-live="polite">
                {editing
                  ? "Save or cancel your changes before deciding."
                  : `${edited ? "Approving applies the edited version." : "Check the evidence before you decide."}${warnings > 0 ? ` ${warnings} warning${warnings === 1 ? "" : "s"} above.` : ""}`}
              </p>
              <div className="flex gap-2">
                {editing ? (
                  <>
                    <Button
                      type="button"
                      variant="secondary"
                      size="lg"
                      className="flex-1 sm:flex-none"
                      onClick={() => {
                        setEditor(null);
                        setNotice(null);
                      }}
                      disabled={busy !== ""}
                    >
                      Cancel
                    </Button>
                    <Button type="button" size="lg" className="flex-1 sm:flex-none" onClick={() => void save()} disabled={busy !== "" || !readEditor(editor).ok}>
                      {busy === "save" ? <Loader2 className="animate-spin" /> : <Save />} Save changes
                    </Button>
                  </>
                ) : (
                  <>
                    <Button type="button" variant="destructive" size="lg" className="flex-1 px-3 sm:flex-none sm:px-5" onClick={() => setDenyOpen(true)} disabled={busy !== ""}>
                      <Trash2 /> Deny
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="lg"
                      className="flex-1 px-3 sm:flex-none sm:px-5"
                      onClick={() => {
                        setEditor(startEditor(finalContent(view)));
                        setNotice(null);
                      }}
                      disabled={busy !== ""}
                    >
                      <Pencil /> Edit
                    </Button>
                    <Button type="button" size="lg" className="flex-1 px-3 sm:flex-none sm:px-5" onClick={() => void approve()} disabled={busy !== ""}>
                      {busy === "approve" ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Approve
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        <DenyDialog open={denyOpen} busy={busy === "deny"} onCancel={() => setDenyOpen(false)} onConfirm={() => void deny()} />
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
