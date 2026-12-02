import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field } from "@/components/profiles/formParts";
import { EntityPicker, type PickedEntity } from "@/components/profiles/EntityPicker";
import { Button } from "@/components/ui/button";
import { amountInput } from "@/lib/deals";
import type { DealMeta } from "@/types/deal";

/** The values typed for missing gate fields, kept as text until they are sent. */
export interface GateDraft {
  amount: string;
  currency: string;
  next_step: string;
  next_step_date: string;
  expected_close_date: string;
  close_date: string;
  loss_reason_id: string;
  loss_note: string;
  competitors: string;
  main_contact: PickedEntity | null;
}

export function emptyDraft(currency = "ZMW"): GateDraft {
  return {
    amount: "",
    currency,
    next_step: "",
    next_step_date: "",
    expected_close_date: "",
    close_date: "",
    loss_reason_id: "",
    loss_note: "",
    competitors: "",
    main_contact: null,
  };
}

/**
 * Inputs for the gate fields a deal is missing, so they can be filled in place
 * and the deal moved in one step. Only the fields asked for are shown.
 */
export function GateFieldInputs({
  fields,
  draft,
  onChange,
  meta,
  idPrefix,
}: {
  fields: string[];
  draft: GateDraft;
  onChange: (d: GateDraft) => void;
  meta: DealMeta | null;
  idPrefix: string;
}) {
  const set = <K extends keyof GateDraft>(k: K, v: GateDraft[K]) => onChange({ ...draft, [k]: v });
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {fields.includes("main_contact") && (
        <Field label="Main contact" className="sm:col-span-2" hint="Added to the buying committee and marked as the main contact.">
          {draft.main_contact ? (
            <div className="flex items-center justify-between gap-2 rounded-md border border-line px-3 py-2 text-sm">
              <span className="min-w-0 truncate font-semibold">{draft.main_contact.name}</span>
              <Button type="button" variant="ghost" size="sm" onClick={() => set("main_contact", null)}>
                Change
              </Button>
            </div>
          ) : (
            <EntityPicker kind="person" onPick={(p) => set("main_contact", p)} placeholder="Search people" />
          )}
        </Field>
      )}
      {fields.includes("value") && (
        <Field label="Value" htmlFor={`${idPrefix}-amount`} className="sm:col-span-2">
          <div className="flex gap-2">
            <Select value={draft.currency} onValueChange={(v) => set("currency", v)}>
              <SelectTrigger className="w-24 shrink-0 font-mono" aria-label="Currency">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(meta?.currencies ?? ["ZMW"]).map((c) => (
                  <SelectItem key={c} value={c} className="font-mono">
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              id={`${idPrefix}-amount`}
              inputMode="decimal"
              className="font-mono"
              value={draft.amount}
              onChange={(e) => set("amount", e.target.value)}
              onBlur={() => {
                const n = Number(draft.amount.replace(/[,\s]/g, ""));
                if (draft.amount && Number.isFinite(n)) set("amount", amountInput(n));
              }}
              placeholder="1,200,000"
            />
          </div>
        </Field>
      )}
      {fields.includes("next_step") && (
        <>
          <Field label="Next step" htmlFor={`${idPrefix}-ns`}>
            <Input id={`${idPrefix}-ns`} value={draft.next_step} maxLength={500} onChange={(e) => set("next_step", e.target.value)} placeholder="Send the revised quote" />
          </Field>
          <Field label="Next step date" htmlFor={`${idPrefix}-nsd`}>
            <Input id={`${idPrefix}-nsd`} type="date" value={draft.next_step_date} onChange={(e) => set("next_step_date", e.target.value)} />
          </Field>
        </>
      )}
      {fields.includes("expected_close_date") && (
        <Field label="Expected close date" htmlFor={`${idPrefix}-ecd`}>
          <Input id={`${idPrefix}-ecd`} type="date" value={draft.expected_close_date} onChange={(e) => set("expected_close_date", e.target.value)} />
        </Field>
      )}
      {fields.includes("close_date") && (
        <Field label="Close date" htmlFor={`${idPrefix}-cd`}>
          <Input id={`${idPrefix}-cd`} type="date" value={draft.close_date} onChange={(e) => set("close_date", e.target.value)} />
        </Field>
      )}
      {fields.includes("competitors") && (
        <Field label="Competitors" htmlFor={`${idPrefix}-comp`} className="sm:col-span-2" hint="Separate names with commas.">
          <Input id={`${idPrefix}-comp`} value={draft.competitors} onChange={(e) => set("competitors", e.target.value)} placeholder="Example Safety Ltd, Copperbelt Supplies" />
        </Field>
      )}
      {fields.includes("loss_reason") && (
        <>
          <Field label="Loss reason" htmlFor={`${idPrefix}-lr`} className="sm:col-span-2">
            <Select value={draft.loss_reason_id} onValueChange={(v) => set("loss_reason_id", v)}>
              <SelectTrigger id={`${idPrefix}-lr`}>
                <SelectValue placeholder="Choose a reason" />
              </SelectTrigger>
              <SelectContent>
                {(meta?.loss_reasons ?? [])
                  .filter((r) => !r.archived)
                  .map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.label}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Note on the loss (optional)" htmlFor={`${idPrefix}-ln`} className="sm:col-span-2">
            <Textarea id={`${idPrefix}-ln`} rows={2} maxLength={1000} value={draft.loss_note} onChange={(e) => set("loss_note", e.target.value)} />
          </Field>
        </>
      )}
    </div>
  );
}

/** Turns a draft into the fields of a move or edit; returns an error text for bad input. */
export function draftToFields(fields: string[], d: GateDraft): { fields: Record<string, unknown>; error?: string } {
  const out: Record<string, unknown> = {};
  if (fields.includes("value") && d.amount.trim()) {
    const t = d.amount.replace(/[,\s]/g, "");
    if (!/^\d+(\.\d{1,2})?$/.test(t)) return { fields: out, error: "Enter the value as a number, with at most two decimals." };
    out.amount = Number(t);
    out.currency = d.currency;
  }
  if (fields.includes("next_step")) {
    if (d.next_step.trim()) out.next_step = d.next_step.trim();
    if (d.next_step_date) out.next_step_date = d.next_step_date;
  }
  if (fields.includes("expected_close_date") && d.expected_close_date) out.expected_close_date = d.expected_close_date;
  if (fields.includes("close_date") && d.close_date) out.close_date = d.close_date;
  if (fields.includes("competitors") && d.competitors.trim()) {
    out.competitors = d.competitors
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (fields.includes("loss_reason")) {
    if (d.loss_reason_id) out.loss_reason_id = d.loss_reason_id;
    if (d.loss_note.trim()) out.loss_note = d.loss_note.trim();
  }
  return { fields: out };
}
