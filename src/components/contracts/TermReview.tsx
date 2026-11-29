import { useEffect, useState } from "react";
import { AlertTriangle, Check, CheckCircle, Edit2, Loader2, Sparkles, User, X, XCircle } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field, FormError } from "@/components/profiles/formParts";
import { fmtValue, RENEWAL_LABEL } from "@/lib/contracts";
import { cn } from "@/lib/utils";
import type { ContractTerm, TermKind, TermSpec } from "@/types/contract";

// ─── value input, by kind ────────────────────────────────────────────────────

function splitDuration(v: string): { n: string; unit: string } {
  const m = /^(\d+)\s+(day|days|month|months|year|years)$/.exec(v.trim());
  if (!m) return { n: "", unit: "days" };
  return { n: m[1], unit: m[2].endsWith("s") ? m[2] : `${m[2]}s` };
}

function amountParts(v: string): { cur: string; n: string } {
  const m = /^([A-Z]{3})\s+(\d+(?:\.\d+)?)$/.exec(v.trim());
  return m ? { cur: m[1], n: m[2] } : { cur: "ZMW", n: "" };
}

/** A number and a unit. The unit is kept even before a number is typed. */
function DurationInput({ value, onChange, id, ariaLabel }: { value: string; onChange: (v: string) => void; id: string; ariaLabel?: string }) {
  const parsed = splitDuration(value);
  const [unit, setUnit] = useState(parsed.unit);
  useEffect(() => {
    if (parsed.n) setUnit(parsed.unit);
  }, [parsed.n, parsed.unit]);
  const set = (n: string, u: string) => onChange(n ? `${n} ${u}` : "");
  return (
    <div className="flex gap-2">
      <Input id={id} type="number" min={1} inputMode="numeric" value={parsed.n} onChange={(e) => set(e.target.value, unit)} className="w-28 font-mono" aria-label={ariaLabel} />
      <Select
        value={unit}
        onValueChange={(u) => {
          setUnit(u);
          set(parsed.n, u);
        }}
      >
        <SelectTrigger className="w-36" aria-label="Unit">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="days">days</SelectItem>
          <SelectItem value="months">months</SelectItem>
          <SelectItem value="years">years</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}

const CURRENCIES = ["ZMW", "USD", "ZAR", "EUR", "GBP"];

/** An amount with its currency (ZMW unless the contract says otherwise); at most two decimals. */
function AmountInput({ value, onChange, id, ariaLabel }: { value: string; onChange: (v: string) => void; id: string; ariaLabel?: string }) {
  const parsed = amountParts(value);
  const [cur, setCur] = useState(parsed.cur);
  const [text, setText] = useState(parsed.n);
  useEffect(() => {
    const p = amountParts(value);
    if (p.n) {
      setCur(p.cur);
      setText((t) => (Number(t) === Number(p.n) ? t : p.n));
    }
  }, [value]);
  const emit = (c: string, n: string) => onChange(n && !n.endsWith(".") ? `${c} ${n}` : "");
  const currencies = CURRENCIES.includes(cur) ? CURRENCIES : [cur, ...CURRENCIES];
  return (
    <div className="flex items-center gap-2">
      <Select
        value={cur}
        onValueChange={(c) => {
          setCur(c);
          emit(c, text);
        }}
      >
        <SelectTrigger className="w-24 font-mono" aria-label="Currency">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {currencies.map((c) => (
            <SelectItem key={c} value={c} className="font-mono">
              {c}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Input
        id={id}
        inputMode="decimal"
        value={text}
        aria-label={ariaLabel}
        onChange={(e) => {
          const raw = e.target.value.replace(/[^\d.]/g, "");
          const m = /^(\d*)(\.?\d{0,2})/.exec(raw);
          const n = m ? m[1] + m[2] : "";
          setText(n);
          emit(cur, n);
        }}
        className="font-mono"
        placeholder="1250000"
      />
    </div>
  );
}

/** An input for a term value. It returns the value in the form the backend expects. */
export function TermValueInput({ kind, value, onChange, id, ariaLabel }: { kind: TermKind; value: string; onChange: (v: string) => void; id: string; ariaLabel?: string }) {
  if (kind === "DATE") {
    return <Input id={id} type="date" value={value} onChange={(e) => onChange(e.target.value)} className="font-mono" aria-label={ariaLabel} />;
  }
  if (kind === "DURATION") {
    return <DurationInput value={value} onChange={onChange} id={id} ariaLabel={ariaLabel} />;
  }
  if (kind === "AMOUNT") {
    return <AmountInput value={value} onChange={onChange} id={id} ariaLabel={ariaLabel} />;
  }
  if (kind === "RENEWAL") {
    return (
      <Select value={value || undefined} onValueChange={onChange}>
        <SelectTrigger id={id} aria-label={ariaLabel}>
          <SelectValue placeholder="Choose" />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(RENEWAL_LABEL).map(([k, label]) => (
            <SelectItem key={k} value={k}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }
  return <Textarea id={id} value={value} onChange={(e) => onChange(e.target.value)} rows={3} maxLength={1000} aria-label={ariaLabel} />;
}

// ─── one term ────────────────────────────────────────────────────────────────

const REVIEW_BADGE: Record<string, { label: string; className: string; Icon: typeof Check }> = {
  CONFIRMED: { label: "Confirmed", className: "bg-positive-tint text-positive", Icon: CheckCircle },
  EDITED: { label: "Corrected", className: "bg-positive-tint text-positive", Icon: CheckCircle },
  REJECTED: { label: "Rejected", className: "bg-surface-2 text-text-secondary", Icon: XCircle },
  PENDING: { label: "To check", className: "bg-caution-tint text-caution", Icon: AlertTriangle },
};

/**
 * A term with its source quote beside it. A person confirms, corrects or rejects
 * it; a confirmed value beats the AI value and says who confirmed it.
 */
export function TermRow({
  term,
  canManage,
  onConfirm,
  onEdit,
  onReject,
}: {
  term: ContractTerm;
  canManage: boolean;
  onConfirm: () => Promise<void>;
  onEdit: (value: string) => Promise<void>;
  onReject: () => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(term.value);
  const [busy, setBusy] = useState<"" | "confirm" | "edit" | "reject">("");
  const [error, setError] = useState("");
  useEffect(() => {
    setDraft(term.value || term.ai_value);
  }, [term.value, term.ai_value]);

  const run = async (kind: "confirm" | "edit" | "reject", fn: () => Promise<void>) => {
    setBusy(kind);
    setError("");
    try {
      await fn();
      setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setBusy("");
    }
  };

  const badge = REVIEW_BADGE[term.review] ?? REVIEW_BADGE.PENDING;
  const rejected = term.review === "REJECTED";
  const shown = fmtValue(term.kind, term.value);
  const mono = term.kind === "AMOUNT" || term.kind === "DATE" || term.kind === "DURATION";
  const aiDiffers = term.review === "EDITED" && term.ai_value && term.ai_value !== term.user_value;

  return (
    <li className={cn("grid min-w-0 gap-3 py-4 first:pt-0 last:pb-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-6", rejected && "opacity-70")}>
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold text-text-primary">{term.label}</h3>
          <span className={cn("inline-flex h-6 items-center gap-1 rounded-pill pl-2 pr-2.5 text-xs font-semibold", badge.className)}>
            <badge.Icon size={13} aria-hidden="true" />
            {badge.label}
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-text-muted">
            {term.source === "AI" ? <Sparkles size={13} aria-hidden="true" /> : <User size={13} aria-hidden="true" />}
            {term.source === "AI" ? `Read by AI, ${Math.round(term.confidence * 100)}% sure` : "Typed by a person"}
          </span>
        </div>

        {editing ? (
          <div className="space-y-2">
            <TermValueInput kind={term.kind} id={`term-${term.id}`} value={draft} onChange={setDraft} ariaLabel={term.label} />
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => run("edit", () => onEdit(draft))} disabled={!draft.trim() || !!busy}>
                {busy === "edit" ? <Loader2 className="animate-spin" /> : <Check />} Save
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setEditing(false)} disabled={!!busy}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <p className={cn("break-words text-base text-text-primary", mono && "font-mono", rejected && "line-through")}>
            {shown || <span className="text-sm italic text-text-muted">No value could be read</span>}
          </p>
        )}

        {aiDiffers && (
          <p className="text-xs text-text-muted">
            The AI read <span className="font-mono">{fmtValue(term.kind, term.ai_value)}</span>.
          </p>
        )}
        {term.uncertain && term.review === "PENDING" && (
          <p className="flex items-start gap-1.5 rounded-md bg-caution-tint px-3 py-2 text-sm text-caution">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{term.uncertain_reason || "Check this value."}</span>
          </p>
        )}
        {term.reviewed_by && term.review !== "PENDING" && (
          <p className="text-xs text-text-muted">
            {badge.label} by {term.reviewed_by}
            {term.uncertain && term.source === "AI" && ` · it had been flagged: ${term.uncertain_reason}`}
          </p>
        )}

        {canManage && !editing && (
          <div className="flex flex-wrap gap-2">
            {term.review === "PENDING" && term.value && (
              <Button size="sm" onClick={() => run("confirm", onConfirm)} disabled={!!busy}>
                {busy === "confirm" ? <Loader2 className="animate-spin" /> : <Check />} Confirm
              </Button>
            )}
            <Button size="sm" variant="secondary" onClick={() => setEditing(true)} disabled={!!busy}>
              <Edit2 /> {term.review === "PENDING" ? "Correct" : "Change"}
            </Button>
            {!rejected && (
              <Button size="sm" variant="ghost" onClick={() => run("reject", onReject)} disabled={!!busy}>
                {busy === "reject" ? <Loader2 className="animate-spin" /> : <X />} Reject
              </Button>
            )}
          </div>
        )}
        {error && <FormError>{error}</FormError>}
      </div>

      <figure className="min-w-0 rounded-md border border-line bg-surface-2 p-3">
        {term.quote ? (
          <blockquote className="break-words font-mono text-sm leading-relaxed text-text-primary">“{term.quote}”</blockquote>
        ) : (
          <p className="text-sm text-text-muted">No quote was given for this value.</p>
        )}
        <figcaption className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
          {term.citation ? <span className="font-mono">{term.citation}</span> : <span>No page or clause given</span>}
          {term.source === "AI" && !term.quote_found && term.quote && (
            <span className="inline-flex items-center gap-1 text-caution">
              <AlertTriangle size={12} aria-hidden="true" /> Not found in the file
            </span>
          )}
        </figcaption>
      </figure>
    </li>
  );
}

// ─── a term typed by hand ────────────────────────────────────────────────────

/** Adds a term the AI missed, or every term when the file could not be read. */
export function ManualTermForm({
  specs,
  onAdd,
  onCancel,
  initialKey,
}: {
  specs: TermSpec[];
  onAdd: (t: { key: string; value: string; clause?: string; page?: number; quote?: string }) => Promise<void>;
  onCancel?: () => void;
  initialKey?: string;
}) {
  const [key, setKey] = useState(initialKey ?? specs[0]?.key ?? "");
  const [value, setValue] = useState("");
  const [clause, setClause] = useState("");
  const [page, setPage] = useState("");
  const [quote, setQuote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const spec = specs.find((s) => s.key === key);

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      await onAdd({ key, value, clause: clause.trim() || undefined, page: page ? Number(page) : undefined, quote: quote.trim() || undefined });
      setValue("");
      setClause("");
      setPage("");
      setQuote("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the term.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Term" htmlFor="mt-key">
          <Select
            value={key}
            onValueChange={(k) => {
              setKey(k);
              setValue("");
            }}
          >
            <SelectTrigger id="mt-key">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {specs.map((s) => (
                <SelectItem key={s.key} value={s.key}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        {spec && (
          <Field label="Value" htmlFor="mt-value">
            <TermValueInput kind={spec.kind} id="mt-value" value={value} onChange={setValue} />
          </Field>
        )}
        <Field label="Clause (optional)" htmlFor="mt-clause">
          <Input id="mt-clause" value={clause} onChange={(e) => setClause(e.target.value)} maxLength={60} className="font-mono" placeholder="12.1" />
        </Field>
        <Field label="Page (optional)" htmlFor="mt-page">
          <Input id="mt-page" type="number" min={1} inputMode="numeric" value={page} onChange={(e) => setPage(e.target.value)} className="font-mono" />
        </Field>
      </div>
      <Field label="Words in the contract (optional)" htmlFor="mt-quote" hint="Copy the sentence the value comes from, so others can check it.">
        <Textarea id="mt-quote" value={quote} onChange={(e) => setQuote(e.target.value)} rows={2} maxLength={600} />
      </Field>
      {error && <FormError>{error}</FormError>}
      <div className="flex flex-wrap gap-2">
        <Button onClick={save} disabled={!value.trim() || busy}>
          {busy && <Loader2 className="animate-spin" />} Save term
        </Button>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
        )}
      </div>
    </div>
  );
}
