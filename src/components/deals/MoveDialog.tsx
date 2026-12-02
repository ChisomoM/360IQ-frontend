import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Loader2, ShieldAlert } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field, FormError } from "@/components/profiles/formParts";
import { addCommitteeMember, asGateBlock, asStageChanged, moveDeal, notifyDealsChanged, updateCommitteeMember } from "@/lib/api/deals";
import { missingFor, todayISO } from "@/lib/deals";
import type { Deal, DealDetail, DealMeta, MissingField } from "@/types/deal";
import { GateFieldInputs, draftToFields, emptyDraft, type GateDraft } from "./GateFieldInputs";

/**
 * Moves a deal to a stage. Shows what the stage needs and lets the user fill it
 * in place; the fields and the move are saved together. A manager can move past
 * the gate with a reason. The server checks everything again.
 */
export function MoveDialog({
  open,
  onOpenChange,
  deal,
  meta,
  targetId,
  missing: knownMissing,
  onMoved,
  onStale,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  deal: Deal | DealDetail;
  meta: DealMeta | null;
  /** the stage to move to; when empty the user chooses */
  targetId?: string;
  /** what the server already said is missing, if known */
  missing?: MissingField[];
  onMoved: (d: DealDetail) => void;
  /** the deal was moved by someone else: the deal as it is now */
  onStale?: (d: DealDetail) => void;
}) {
  const stages = useMemo(() => (meta?.stages ?? []).filter((s) => s.id !== deal.stage.id), [meta, deal.stage.id]);
  const [target, setTarget] = useState(targetId ?? "");
  const [draft, setDraft] = useState<GateDraft>(emptyDraft(deal.currency));
  const [serverMissing, setServerMissing] = useState<MissingField[] | null>(knownMissing ?? null);
  const [canOverride, setCanOverride] = useState(Boolean(meta?.can.override_gate));
  const [overriding, setOverriding] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setTarget(targetId ?? "");
    setDraft({ ...emptyDraft(deal.currency), close_date: todayISO() });
    setServerMissing(knownMissing ?? null);
    setCanOverride(Boolean(meta?.can.override_gate));
    setOverriding(false);
    setReason("");
    setError("");
  }, [open, targetId]); // eslint-disable-line react-hooks/exhaustive-deps

  const stage = stages.find((s) => s.id === target) ?? null;
  // what the screen works out from the gate, until the server says otherwise
  const missing = useMemo(() => {
    if (!stage) return [];
    const detail = deal as DealDetail;
    if (serverMissing) return serverMissing;
    if (detail.gates) return detail.gates.find((g) => g.stage_id === stage.id)?.missing ?? [];
    return missingFor(deal, stage, meta);
  }, [stage, serverMissing, deal, meta]);
  const fields = missing.map((m) => m.field);
  const lossLocked = fields.includes("loss_reason");

  const submit = async () => {
    if (!stage) return;
    setError("");
    const { fields: values, error: bad } = draftToFields(fields, draft);
    if (bad) {
      setError(bad);
      return;
    }
    setBusy(true);
    try {
      // a main contact is a committee change, saved first
      if (fields.includes("main_contact") && draft.main_contact) {
        await addCommitteeMember(deal.id, { contact_id: draft.main_contact.id, is_main: true }).catch((e) => {
          // already on the committee: make them main instead
          if ((e as { status?: number }).status === 409) {
            return updateCommitteeMember(deal.id, draft.main_contact!.id, { is_main: true });
          }
          throw e;
        });
      }
      const moved = await moveDeal(deal.id, {
        stage_id: stage.id,
        from_stage_id: deal.stage.id,
        fields: values,
        override_reason: overriding ? reason.trim() : undefined,
      });
      notifyDealsChanged();
      toast.success(`${moved.reference} moved to ${stage.name}.`);
      onOpenChange(false);
      onMoved(moved);
    } catch (e) {
      const gate = asGateBlock(e);
      const stale = asStageChanged(e);
      if (gate) {
        setServerMissing(gate.missing);
        setCanOverride(gate.can_override);
        setError(`${gate.stage.name} still needs: ${gate.missing.map((m) => m.label).join(", ")}.`);
      } else if (stale) {
        toast.error(`${stale.reference} was moved to ${stale.stage.name} by someone else. Nothing was changed.`);
        notifyDealsChanged();
        onOpenChange(false);
        onStale?.(stale);
      } else {
        setError(e instanceof Error ? e.message : "The deal could not be moved.");
      }
    } finally {
      setBusy(false);
    }
  };

  const reasonOk = reason.trim().length >= 10;
  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="max-h-[92vh] w-[calc(100%-1rem)] max-w-lg overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>Move {deal.reference}</DialogTitle>
          <DialogDescription>
            {deal.title}, now in {deal.stage.name}.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {!targetId && (
            <Field label="Move to" htmlFor="mv-stage">
              <Select value={target} onValueChange={(v) => (setTarget(v), setServerMissing(null), setError(""))}>
                <SelectTrigger id="mv-stage">
                  <SelectValue placeholder="Choose a stage" />
                </SelectTrigger>
                <SelectContent>
                  {stages.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
          {stage && missing.length > 0 && (
            <section aria-labelledby="mv-missing" className="space-y-3 rounded-md border border-caution bg-caution-tint p-3">
              <h3 id="mv-missing" className="flex items-center gap-2 text-sm font-semibold text-caution">
                <AlertTriangle size={16} /> {stage.name} needs {missing.length === 1 ? "one more field" : `${missing.length} more fields`}
              </h3>
              <ul className="list-disc pl-5 text-sm text-text-primary">
                {missing.map((m) => (
                  <li key={m.field}>{m.label}</li>
                ))}
              </ul>
              {!overriding && <GateFieldInputs fields={fields} draft={draft} onChange={setDraft} meta={meta} idPrefix="mv" />}
            </section>
          )}
          {stage && missing.length === 0 && <p className="text-sm text-text-secondary">Nothing is missing for {stage.name}.</p>}
          {stage && missing.length > 0 && canOverride && !lossLocked && (
            <div className="space-y-2">
              {!overriding ? (
                <Button type="button" variant="ghost" size="sm" onClick={() => setOverriding(true)}>
                  <ShieldAlert /> Move past the gate as a manager
                </Button>
              ) : (
                <Field label="Why move without these fields?" htmlFor="mv-reason" hint="At least 10 characters. The reason and the missing fields are recorded and audited.">
                  <Textarea id="mv-reason" rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
                </Field>
              )}
            </div>
          )}
          {error && <FormError>{error}</FormError>}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={!stage || busy || (overriding && !reasonOk)}>
            {busy && <Loader2 className="animate-spin" />}
            {overriding ? "Move past the gate" : missing.length > 0 ? "Save and move" : "Move"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
