import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Loader2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field, FormError } from "@/components/profiles/formParts";
import { EntityPicker, type PickedEntity } from "@/components/profiles/EntityPicker";
import { asDealExists, asGateBlock, createDeal, newClientKey, notifyDealsChanged, type CreateDealBody } from "@/lib/api/deals";
import { amountInput, parseAmount } from "@/lib/deals";
import type { DealDetail } from "@/types/deal";
import { useDealMeta } from "./useDealMeta";

export interface CreateDealDialogProps {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  /** where the deal is created from */
  source: CreateDealBody["source"];
  /** a fixed company (company page) */
  company?: { id: string; name: string };
  /** a confirmed CaptureIQ lead: company, main contact and lead source come from it */
  captureId?: string;
  /** a fixed stage (a board column) */
  stageId?: string;
  defaultTitle?: string;
  onCreated: (d: DealDetail) => void;
}

/**
 * Creates a deal. Used from a company page, the lead inbox, the board, and by
 * other modules (Trajectory mounts it with source "TRAJECTORY"). One client key
 * per opened form makes a retry on a dropped connection return the same deal.
 */
export function CreateDealDialog({ open, onOpenChange, source, company: fixedCompany, captureId, stageId, defaultTitle, onCreated }: CreateDealDialogProps) {
  const { meta } = useDealMeta();
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState<PickedEntity | null>(null);
  const [main, setMain] = useState<PickedEntity | null>(null);
  const [currency, setCurrency] = useState("ZMW");
  const [amount, setAmount] = useState("");
  const [expected, setExpected] = useState("");
  const [nextStep, setNextStep] = useState("");
  const [nextStepDate, setNextStepDate] = useState("");
  const [stage, setStage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [existing, setExisting] = useState<{ deal_id: string; reference: string } | null>(null);
  const key = useRef("");

  useEffect(() => {
    if (!open) return;
    key.current = newClientKey();
    setTitle(defaultTitle ?? "");
    setCompany(fixedCompany ? { id: fixedCompany.id, name: fixedCompany.name, detail: "" } : null);
    setMain(null);
    setCurrency(meta?.base_currency ?? "ZMW");
    setAmount("");
    setExpected("");
    setNextStep("");
    setNextStepDate("");
    setStage(stageId ?? "");
    setError("");
    setExisting(null);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const stageName = meta?.stages.find((s) => s.id === (stageId || stage))?.name;
  const needs = meta?.stages.find((s) => s.id === (stageId || stage))?.required_fields ?? [];

  const save = async (allowDuplicate = false) => {
    setError("");
    const value = parseAmount(amount);
    if (Number.isNaN(value)) {
      setError("Enter the value as a number, with at most two decimals.");
      return;
    }
    const body: CreateDealBody = {
      title: title.trim(),
      source,
      client_key: key.current,
      company_id: captureId && !company ? undefined : company?.id,
      capture_id: captureId,
      stage_id: stageId || stage || undefined,
      main_contact_id: main?.id,
      allow_duplicate: allowDuplicate || undefined,
    };
    if (value !== null) {
      body.amount = value;
      body.currency = currency;
    }
    if (expected) body.expected_close_date = expected;
    if (nextStep.trim()) body.next_step = nextStep.trim();
    if (nextStepDate) body.next_step_date = nextStepDate;
    setBusy(true);
    try {
      const d = await createDeal(body);
      notifyDealsChanged();
      toast.success(`${d.reference} created.`);
      onOpenChange(false);
      onCreated(d);
    } catch (e) {
      const gate = asGateBlock(e);
      const dup = asDealExists(e);
      if (gate) setError(`${gate.stage.name} needs: ${gate.missing.map((m) => m.label).join(", ")}. Fill them in, or create the deal in an earlier stage.`);
      else if (dup) setExisting(dup);
      else setError(e instanceof Error ? e.message : "The deal could not be created.");
    } finally {
      setBusy(false);
    }
  };

  const can = title.trim() && (company || captureId) && !busy;
  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="max-h-[92vh] w-[calc(100%-1rem)] max-w-lg overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>{captureId ? "Create deal from this lead" : "Add a deal"}</DialogTitle>
          <DialogDescription>
            {captureId
              ? "The company, main contact and lead source come from the lead. Change them here if needed."
              : stageName
                ? `The deal starts in ${stageName}.`
                : "One opportunity with one company. It starts in the first stage unless you choose another."}
          </DialogDescription>
        </DialogHeader>
        {existing ? (
          <div className="space-y-3">
            <p className="text-sm text-text-primary">
              This lead already has an open deal, <span className="font-mono font-semibold">{existing.reference}</span>.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <Link to={`/admin/deals/${existing.deal_id}`} onClick={() => onOpenChange(false)}>
                  Open existing deal
                </Link>
              </Button>
              <Button variant="secondary" onClick={() => void save(true)} disabled={busy}>
                {busy && <Loader2 className="animate-spin" />} Create another
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <Field label="Title" htmlFor="cd-title">
              <Input id="cd-title" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} placeholder="Site safety equipment 2027" autoFocus />
            </Field>
            {!fixedCompany && (
              <Field label={captureId ? "Company (from the lead unless you choose another)" : "Company"}>
                {company ? (
                  <div className="flex items-center justify-between gap-2 rounded-md border border-line px-3 py-2 text-sm">
                    <span className="min-w-0 truncate font-semibold">{company.name}</span>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setCompany(null)}>
                      Change
                    </Button>
                  </div>
                ) : (
                  <EntityPicker kind="company" onPick={setCompany} />
                )}
              </Field>
            )}
            {!captureId && (
              <Field label="Main contact (optional)">
                {main ? (
                  <div className="flex items-center justify-between gap-2 rounded-md border border-line px-3 py-2 text-sm">
                    <span className="min-w-0 truncate font-semibold">{main.name}</span>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setMain(null)}>
                      Change
                    </Button>
                  </div>
                ) : (
                  <details className="rounded-md border border-line px-3 py-2 text-sm">
                    <summary className="cursor-pointer text-text-secondary">Choose a person</summary>
                    <div className="mt-2">
                      <EntityPicker kind="person" onPick={setMain} />
                    </div>
                  </details>
                )}
              </Field>
            )}
            {!stageId && meta && (
              <Field label="Stage" htmlFor="cd-stage">
                <Select value={stage} onValueChange={setStage}>
                  <SelectTrigger id="cd-stage">
                    <SelectValue placeholder={meta.stages[0]?.name ?? "First stage"} />
                  </SelectTrigger>
                  <SelectContent>
                    {meta.stages
                      .filter((s) => s.kind === "OPEN")
                      .map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </Field>
            )}
            {needs.length > 0 && (
              <p className="rounded-md bg-field px-3 py-2 text-xs text-text-secondary">
                {stageName} needs: {needs.map((f) => meta?.gate_fields.find((g) => g.code === f)?.label ?? f).join(", ")}.
              </p>
            )}
            {meta?.can.view_value !== false && (
              <Field label="Value (optional)" htmlFor="cd-amount">
                <div className="flex gap-2">
                  <Select value={currency} onValueChange={setCurrency}>
                    <SelectTrigger className="w-24 shrink-0 font-mono" aria-label="Currency">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(meta?.currencies ?? ["ZMW", "USD", "GBP", "EUR", "CNY"]).map((c) => (
                        <SelectItem key={c} value={c} className="font-mono">
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    id="cd-amount"
                    inputMode="decimal"
                    className="font-mono"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    onBlur={() => {
                      const v = parseAmount(amount);
                      if (v !== null && !Number.isNaN(v)) setAmount(amountInput(v));
                    }}
                    placeholder="1,200,000"
                  />
                </div>
              </Field>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Expected close date" htmlFor="cd-expected">
                <Input id="cd-expected" type="date" value={expected} onChange={(e) => setExpected(e.target.value)} />
              </Field>
              <Field label="Next step date" htmlFor="cd-nsd">
                <Input id="cd-nsd" type="date" value={nextStepDate} onChange={(e) => setNextStepDate(e.target.value)} />
              </Field>
              <Field label="Next step" htmlFor="cd-ns" className="sm:col-span-2">
                <Input id="cd-ns" value={nextStep} maxLength={500} onChange={(e) => setNextStep(e.target.value)} placeholder="Send the quote" />
              </Field>
            </div>
            {error && <FormError>{error}</FormError>}
          </div>
        )}
        {!existing && (
          <DialogFooter className="gap-2">
            <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={busy}>
              Cancel
            </Button>
            <Button onClick={() => void save()} disabled={!can}>
              {busy && <Loader2 className="animate-spin" />} Create deal
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
