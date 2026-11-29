import { useState } from "react";
import { CheckCircle2, Loader2 } from "@/components/icons";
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
import { Textarea } from "@/components/ui/textarea";

/** The longest note the server accepts. */
const MAX_NOTE = 1000;

/**
 * Asks for the reviewer's note before an approval that needs one. Keep it mounted while the
 * suggestion is open, so the note survives a refused approval.
 */
export function ApprovalNoteDialog({
  open,
  title,
  description,
  busy,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (note: string) => void;
}) {
  const [note, setNote] = useState("");
  const ready = note.trim() !== "";
  return (
    <AlertDialog open={open} onOpenChange={(o) => !o && !busy && onCancel()}>
      <AlertDialogContent className="max-h-[92vh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <label className="block min-w-0 space-y-1">
          <span className="block text-xs font-semibold text-text-secondary">Reviewer note (required)</span>
          <Textarea rows={4} required maxLength={MAX_NOTE} value={note} disabled={busy} onChange={(e) => setNote(e.target.value)} />
        </label>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Go back</AlertDialogCancel>
          <Button type="button" onClick={() => onConfirm(note.trim())} disabled={busy || !ready}>
            {busy ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Approve with note
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
