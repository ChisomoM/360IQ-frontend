// Editing, approving and denying one suggestion. Shared by the review page and the cards on
// the research tab, so both follow the same checks.

import { useState } from "react";
import { toast } from "sonner";
import { approveProposal, denyProposal, errorStatus, errorText, getProposal, saveProposalEdit } from "@/lib/api/proposals";
import type { Proposal } from "@/types/proposal";
import { readEditor, sameJson, startEditor, type EditorState } from "./contentEdit";
import { finalContent } from "./labels";
import { PROPOSAL_RENDERERS } from "./renderers";

export type ReviewNotice = { tone: "risk" | "caution"; text: string };

const DECIDED = "This suggestion has already been decided, so your action was not applied.";

interface Options {
  id: string;
  view: Proposal | null;
  setView: (p: Proposal) => void;
  /** the server no longer has the suggestion, or hides it from this person */
  onMissing: () => void;
  onApproved?: (p: Proposal) => void;
  onDenied: () => void;
}

export function useReview({ id, view, setView, onMissing, onApproved, onDenied }: Options) {
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [busy, setBusy] = useState<"" | "save" | "approve" | "deny">("");
  const [notice, setNotice] = useState<ReviewNotice | null>(null);
  const [denyOpen, setDenyOpen] = useState(false);
  const [readOnly, setReadOnly] = useState(false);
  // the suggestion as it was when the reviewer pressed Approve, while the note is being written
  const [noteFor, setNoteFor] = useState<Proposal | null>(null);

  /** Handles a refused save, approval or denial. */
  const failed = async (e: unknown, fallback: string) => {
    const status = errorStatus(e);
    if (status === 404) {
      onMissing();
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
          onMissing();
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

  const startEdit = () => {
    if (!view) return;
    setEditor(startEditor(finalContent(view)));
    setNotice(null);
  };

  const cancelEdit = () => {
    setEditor(null);
    setNotice(null);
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

  const send = async (seen: Proposal, note?: string) => {
    setBusy("approve");
    setNotice(null);
    try {
      if (!(await stillCurrent(seen, "This suggestion changed since you opened it. Check it again, then approve."))) return;
      const approved = await approveProposal(id, note);
      setView(approved);
      toast.success("Suggestion approved.");
      onApproved?.(approved);
    } catch (e) {
      await failed(e, "Could not approve this suggestion.");
    } finally {
      setNoteFor(null);
      setBusy("");
    }
  };

  /** Approves at once, or first asks for the note when the type needs one. */
  const approve = () => {
    if (!view) return;
    if (PROPOSAL_RENDERERS.get(view.type)?.approvalNote) {
      setNotice(null);
      setNoteFor(view);
      return;
    }
    void send(view);
  };

  const approveWithNote = (note: string) => {
    if (noteFor) void send(noteFor, note);
  };

  const deny = async () => {
    setBusy("deny");
    setNotice(null);
    try {
      await denyProposal(id);
      toast.success("Suggestion denied and deleted.");
      setDenyOpen(false);
      onDenied();
    } catch (e) {
      setDenyOpen(false);
      await failed(e, "Could not deny this suggestion.");
    } finally {
      setBusy("");
    }
  };

  return {
    editor,
    setEditor,
    busy,
    notice,
    readOnly,
    denyOpen,
    setDenyOpen,
    noteOpen: noteFor !== null,
    closeNote: () => setNoteFor(null),
    startEdit,
    cancelEdit,
    save,
    approve,
    approveWithNote,
    deny,
  };
}

export type Review = ReturnType<typeof useReview>;
