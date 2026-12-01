import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { AlertTriangle, Archive, ChevronDown, ChevronUp, Loader2, Lock, Plus, Trash2 } from "@/components/icons";
import { PageTransition } from "@/components/PageTransition";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionBody } from "@/components/shared/SectionBody";
import { SectionCard } from "@/components/shared/SectionCard";
import { Field, FormError } from "@/components/profiles/formParts";
import { resetDealMeta } from "@/components/deals/useDealMeta";
import { addLossReason, addStage, getDealSettings, removeRate, removeStage, reorderStages, setRate, updateLossReason, updateStage } from "@/lib/api/deals";
import { fmtDay } from "@/lib/contracts";
import { todayISO } from "@/lib/deals";
import type { DealMeta, StageConfig } from "@/types/deal";

/** Stages and their gates, loss reasons and exchange rates (deals.configure). */
export function DealSettings() {
  const [meta, setMeta] = useState<DealMeta | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      setMeta(await getDealSettings());
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the settings.");
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  // every change answers with the settings as they are now
  const apply = async (fn: () => Promise<DealMeta>, done?: string) => {
    try {
      setMeta(await fn());
      resetDealMeta();
      if (done) toast.success(done);
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That did not work.");
      return false;
    }
  };

  return (
    <PageTransition>
      <div className="flex w-full min-w-0 flex-col gap-5">
        <PageHeader
          crumb={
            <Link to="/admin/deals" className="hover:underline">
              Deals
            </Link>
          }
          title="Stages and rates"
          description="How your organisation sells: its stages and what each needs, why deals are lost, and the exchange rates used for totals."
        />
        <SectionCard padded={!meta}>
          <SectionBody loading={!meta && !error} error={error || undefined} onRetry={load}>
            {meta && meta.can.configure === false && <p className="p-6 text-sm text-text-secondary">Only admins can change these settings.</p>}
          </SectionBody>
        </SectionCard>
        {meta && (
          <>
            <Stages meta={meta} apply={apply} />
            <Rates meta={meta} apply={apply} />
            <LossReasons meta={meta} apply={apply} />
          </>
        )}
      </div>
    </PageTransition>
  );
}

type Apply = (fn: () => Promise<DealMeta>, done?: string) => Promise<boolean>;

function Stages({ meta, apply }: { meta: DealMeta; apply: Apply }) {
  const open = meta.stages.filter((s) => s.kind === "OPEN");
  const [name, setName] = useState("");
  const [after, setAfter] = useState("");
  const [removing, setRemoving] = useState<StageConfig | null>(null);

  const move = (i: number, d: -1 | 1) => {
    const ids = open.map((s) => s.id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    void apply(() => reorderStages(ids));
  };

  return (
    <SectionCard title="Stages and gates">
      <p className="mb-4 text-sm text-text-secondary">
        A gate lists what a deal needs before it can enter the stage. A new gate does not block deals already in the stage; they show what is missing. Won and Lost are always the last two stages.
      </p>
      <ol className="space-y-3">
        {meta.stages.map((s) => {
          const i = open.findIndex((o) => o.id === s.id);
          return (
            <li key={s.id} className="rounded-md border border-line p-3">
              <div className="flex flex-wrap items-center gap-2">
                {s.kind === "OPEN" ? (
                  <div className="flex flex-col">
                    <Button variant="ghost" size="icon" className="h-6 w-6" aria-label={`Move ${s.name} up`} disabled={i === 0} onClick={() => move(i, -1)}>
                      <ChevronUp />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-6 w-6" aria-label={`Move ${s.name} down`} disabled={i === open.length - 1} onClick={() => move(i, 1)}>
                      <ChevronDown />
                    </Button>
                  </div>
                ) : (
                  <Lock size={16} className="mx-1 text-text-muted" aria-label="Fixed stage" />
                )}
                {s.kind === "OPEN" ? (
                  <Input
                    defaultValue={s.name}
                    aria-label="Stage name"
                    className="h-9 min-w-[10rem] flex-1 font-semibold"
                    maxLength={60}
                    onBlur={(e) => {
                      const v = e.target.value.trim();
                      if (v && v !== s.name) void apply(() => updateStage(s.id, { name: v }), "Renamed.");
                    }}
                  />
                ) : (
                  <span className="flex-1 font-semibold text-text-primary">{s.name}</span>
                )}
                <span className="text-xs text-text-muted">
                  <span className="font-mono">{s.deal_count}</span> {s.deal_count === 1 ? "deal" : "deals"}
                </span>
                {s.kind === "OPEN" && (
                  <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Remove ${s.name}`} disabled={open.length <= 1} onClick={() => setRemoving(s)}>
                    <Trash2 />
                  </Button>
                )}
              </div>
              <fieldset className="mt-3">
                <legend className="text-xs font-medium text-text-muted">Needs before entering</legend>
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-2">
                  {meta.gate_fields
                    .filter((g) => g.code !== "loss_reason" || s.kind === "LOST")
                    .map((g) => {
                      const on = s.required_fields.includes(g.code);
                      const locked = s.kind === "LOST" && g.code === "loss_reason";
                      return (
                        <label key={g.code} className="flex items-center gap-2 text-sm text-text-primary">
                          <input
                            type="checkbox"
                            className="h-4 w-4"
                            checked={on}
                            disabled={locked}
                            onChange={() => {
                              const next = on ? s.required_fields.filter((f) => f !== g.code) : [...s.required_fields, g.code];
                              void apply(() => updateStage(s.id, { required_fields: next }));
                            }}
                          />
                          {g.label}
                          {locked && <span className="text-xs text-text-muted">(always)</span>}
                        </label>
                      );
                    })}
                </div>
              </fieldset>
              <div className="mt-3 flex flex-wrap gap-3">
                <Field label="Win probability %" htmlFor={`p-${s.id}`} className="w-36">
                  <Input
                    id={`p-${s.id}`}
                    type="number"
                    min={0}
                    max={100}
                    className="font-mono"
                    defaultValue={s.probability ?? ""}
                    onBlur={(e) => {
                      const v = Number(e.target.value);
                      if (e.target.value !== "" && v !== s.probability) void apply(() => updateStage(s.id, { probability: v }));
                    }}
                  />
                </Field>
                {s.kind === "OPEN" && (
                  <Field label="Expected days in stage" htmlFor={`e-${s.id}`} className="w-44" hint="Longer is shown as stuck.">
                    <Input
                      id={`e-${s.id}`}
                      type="number"
                      min={0}
                      className="font-mono"
                      defaultValue={s.expected_days ?? ""}
                      onBlur={(e) => {
                        const v = e.target.value === "" ? 0 : Number(e.target.value);
                        if (v !== (s.expected_days ?? 0)) void apply(() => updateStage(s.id, { expected_days: v }));
                      }}
                    />
                  </Field>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <div className="mt-5 grid grid-cols-1 items-end gap-3 border-t border-line pt-4 sm:grid-cols-[1fr_14rem_auto]">
        <Field label="Add a stage" htmlFor="st-name" hint="For example Tender or RFP.">
          <Input id="st-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Tender" />
        </Field>
        <Field label="After" htmlFor="st-after">
          <Select value={after} onValueChange={setAfter}>
            <SelectTrigger id="st-after">
              <SelectValue placeholder={`After ${open[open.length - 1]?.name ?? "the last stage"}`} />
            </SelectTrigger>
            <SelectContent>
              {open.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  After {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Button
          disabled={!name.trim()}
          onClick={async () => {
            if (await apply(() => addStage({ name: name.trim(), after_stage_id: after || undefined }), `${name.trim()} added.`)) {
              setName("");
              setAfter("");
            }
          }}
        >
          <Plus /> Add stage
        </Button>
      </div>
      {removing && <RemoveStage stage={removing} stages={open} onClose={() => setRemoving(null)} apply={apply} />}
    </SectionCard>
  );
}

function RemoveStage({ stage, stages, onClose, apply }: { stage: StageConfig; stages: StageConfig[]; onClose: () => void; apply: Apply }) {
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);
  const needsTarget = stage.deal_count > 0;
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="w-[calc(100%-1rem)] max-w-md p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>Remove {stage.name}?</DialogTitle>
          <DialogDescription>
            {needsTarget
              ? `${stage.deal_count} ${stage.deal_count === 1 ? "deal is" : "deals are"} in ${stage.name}. They move to the stage you choose, without its gate, and each move is recorded as "Stage removed".`
              : "No deal is in this stage. Past moves keep its name in the history."}
          </DialogDescription>
        </DialogHeader>
        {needsTarget && (
          <Field label="Move its deals to" htmlFor="rm-target">
            <Select value={target} onValueChange={setTarget}>
              <SelectTrigger id="rm-target">
                <SelectValue placeholder="Choose a stage" />
              </SelectTrigger>
              <SelectContent>
                {stages
                  .filter((s) => s.id !== stage.id)
                  .map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </Field>
        )}
        <DialogFooter className="gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Keep it
          </Button>
          <Button
            variant="danger"
            disabled={busy || (needsTarget && !target)}
            onClick={async () => {
              setBusy(true);
              if (await apply(() => removeStage(stage.id, target || undefined), `${stage.name} removed.`)) onClose();
              setBusy(false);
            }}
          >
            {busy && <Loader2 className="animate-spin" />} Remove
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Rates({ meta, apply }: { meta: DealMeta; apply: Apply }) {
  const others = meta.currencies.filter((c) => c !== meta.base_currency);
  const [currency, setCurrency] = useState(others[0] ?? "USD");
  const [rate, setRateText] = useState("");
  const [day, setDay] = useState(todayISO());
  const [error, setError] = useState("");
  const current = others.map((c) => meta.rates.find((r) => r.currency === c && r.current) ?? null);

  const save = async () => {
    const v = Number(rate.replace(/[,\s]/g, ""));
    if (!Number.isFinite(v) || v <= 0) {
      setError("Enter the rate as a number above 0.");
      return;
    }
    setError("");
    if (await apply(() => setRate({ currency, rate: v, effective_date: day }), "Rate saved.")) setRateText("");
  };

  return (
    <SectionCard title="Exchange rates">
      <p className="mb-3 text-sm text-text-secondary">
        Totals across deals are converted to <span className="font-mono">{meta.base_currency}</span> and marked approximate. Open deals use the rate in effect today; won and lost deals use the rate on their close date. Every deal keeps its own currency.
      </p>
      {meta.rates_stale && (
        <p className="mb-3 flex items-start gap-2 rounded-md bg-field px-3 py-2 text-sm text-text-secondary">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-caution" />
          The rate for {meta.stale_currencies.join(", ")} is missing or older than 30 days. Deals in {meta.stale_currencies.length === 1 ? "it" : "them"} are converted with it.
        </p>
      )}
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {others.map((c, i) => (
          <li key={c} className="rounded-md border border-line px-3 py-2 text-sm">
            <span className="font-mono">1 {c}</span> ={" "}
            {current[i] ? (
              <>
                <span className="font-mono font-semibold">
                  {meta.base_currency} {current[i]!.rate}
                </span>
                <span className="block text-xs text-text-muted">
                  from {fmtDay(current[i]!.effective_date)}
                  {current[i]!.set_by ? `, by ${current[i]!.set_by}` : ""}
                </span>
              </>
            ) : (
              <span className="text-text-muted">no rate yet</span>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-4 grid grid-cols-1 items-end gap-3 border-t border-line pt-4 sm:grid-cols-[7rem_1fr_11rem_auto]">
        <Field label="Currency" htmlFor="rt-cur">
          <Select value={currency} onValueChange={setCurrency}>
            <SelectTrigger id="rt-cur" className="font-mono">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {others.map((c) => (
                <SelectItem key={c} value={c} className="font-mono">
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label={`1 ${currency} in ${meta.base_currency}`} htmlFor="rt-rate">
          <Input id="rt-rate" inputMode="decimal" className="font-mono" value={rate} onChange={(e) => setRateText(e.target.value)} placeholder="26.50" />
        </Field>
        <Field label="In effect from" htmlFor="rt-day">
          <Input id="rt-day" type="date" value={day} onChange={(e) => setDay(e.target.value)} />
        </Field>
        <Button onClick={() => void save()} disabled={!rate.trim() || !day}>
          Save rate
        </Button>
      </div>
      {error && <div className="mt-3"><FormError>{error}</FormError></div>}
      {meta.rates.length > 0 && (
        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-semibold text-signal-text">All rates ({meta.rates.length})</summary>
          <ul className="mt-2 divide-y divide-line text-sm">
            {meta.rates.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="font-mono">
                    1 {r.currency} = {meta.base_currency} {r.rate}
                  </span>{" "}
                  <span className="text-xs text-text-muted">
                    from {fmtDay(r.effective_date)}
                    {r.set_by ? `, ${r.set_by}` : ""}
                    {r.current ? ", in effect" : ""}
                  </span>
                </span>
                <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Remove this rate" onClick={() => void apply(() => removeRate(r.id), "Rate removed.")}>
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </SectionCard>
  );
}

function LossReasons({ meta, apply }: { meta: DealMeta; apply: Apply }) {
  const [label, setLabel] = useState("");
  return (
    <SectionCard title="Loss reasons">
      <p className="mb-3 text-sm text-text-secondary">A lost deal always gets one of these. Archived reasons stay on old deals but cannot be chosen.</p>
      <ul className="divide-y divide-line">
        {meta.loss_reasons.map((r) => (
          <li key={r.id} className="flex items-center gap-2 py-2">
            <Input
              defaultValue={r.label}
              aria-label="Loss reason"
              maxLength={80}
              className={`h-9 flex-1 ${r.archived ? "text-text-muted line-through" : ""}`}
              onBlur={(e) => {
                const v = e.target.value.trim();
                if (v && v !== r.label) void apply(() => updateLossReason(r.id, { label: v }), "Renamed.");
              }}
            />
            <Button variant="ghost" size="sm" onClick={() => void apply(() => updateLossReason(r.id, { archived: !r.archived }))}>
              <Archive /> {r.archived ? "Restore" : "Archive"}
            </Button>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex gap-2">
        <Input value={label} maxLength={80} onChange={(e) => setLabel(e.target.value)} placeholder="Add a reason" aria-label="New loss reason" />
        <Button
          disabled={!label.trim()}
          onClick={async () => {
            if (await apply(() => addLossReason(label.trim()), "Reason added.")) setLabel("");
          }}
        >
          <Plus /> Add
        </Button>
      </div>
    </SectionCard>
  );
}
