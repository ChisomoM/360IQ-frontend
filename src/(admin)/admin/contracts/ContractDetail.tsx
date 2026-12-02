import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { AlertTriangle, ArrowLeft, Check, Circle, Edit2, ExternalLink, Loader2, Plus, RefreshCw, ScrollText, X } from "@/components/icons";
import { PageTransition } from "@/components/PageTransition";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionBody } from "@/components/shared/SectionBody";
import { SectionCard } from "@/components/shared/SectionCard";
import { EntityPicker } from "@/components/profiles/EntityPicker";
import { Field, FormError } from "@/components/profiles/formParts";
import { ContractStatusBadge } from "@/components/contracts/ContractStatusBadge";
import { DealPicker, type PickedDeal } from "@/components/deals/DealPicker";
import { LookaheadRing } from "@/components/contracts/LookaheadRing";
import { ManualTermForm, TermRow } from "@/components/contracts/TermReview";
import { ContractSigningCard } from "@/components/esign/ContractSigningCard";
import {
  addTerm,
  confirmTerm,
  editTerm,
  getContract,
  getContractMeta,
  notifyContractsChanged,
  rejectTerm,
  rereadContract,
  updateContract,
} from "@/lib/api/contracts";
import { fmtAmount, fmtDay, isReading, relDays, RENEWAL_LABEL, STAGE_STEPS, STATUS_TONE } from "@/lib/contracts";
import { cn } from "@/lib/utils";
import type { Contract, ContractMeta, Ref } from "@/types/contract";

const POLL_MS = 2000;

/** Progress while the file is read: each step in words, nothing spinning on its own. */
function ReadingProgress({ contract, since }: { contract: Contract; since: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const steps = STAGE_STEPS.filter((s) => s.stage !== "READING_SCAN" || contract.stage === "READING_SCAN" || contract.read_method === "SCAN");
  const at = Math.max(0, steps.findIndex((s) => s.stage === contract.stage));
  const seconds = Math.round((now - since) / 1000);
  return (
    <SectionCard title="Reading the contract" actions={<span className="font-mono text-sm text-text-muted">{seconds}s</span>}>
      <ol className="space-y-3" aria-live="polite">
        {steps.map((s, i) => {
          const done = contract.stage !== "QUEUED" && i < at;
          const current = contract.stage !== "QUEUED" && i === at;
          return (
            <li key={s.stage} className="flex items-center gap-3 text-sm">
              <span
                className={cn(
                  "grid h-6 w-6 shrink-0 place-items-center rounded-pill",
                  done ? "bg-positive-tint text-positive" : current ? "bg-signal-tint text-signal-text" : "bg-surface-2 text-text-muted",
                )}
                aria-hidden="true"
              >
                {done ? <Check size={14} /> : <Circle size={10} />}
              </span>
              <span className={cn(current ? "font-semibold text-text-primary" : done ? "text-text-secondary" : "text-text-muted")}>
                {s.label}
                {current && <span className="sr-only"> (in progress)</span>}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-4 text-sm text-text-secondary">
        {contract.stage === "QUEUED" ? "Waiting to start." : "A typical contract takes under a minute."} You can leave this page; the terms will be here when you come back.
      </p>
    </SectionCard>
  );
}

function KeyDate({ label, value, sub, emphasis, note }: { label: string; value: string | null; sub?: string; emphasis?: boolean; note?: string }) {
  return (
    <div className={cn("min-w-0 rounded-md p-3", emphasis ? "bg-caution-tint" : "bg-surface-2")}>
      <dt className={cn("text-xs font-semibold", emphasis ? "text-caution" : "text-text-muted")}>{label}</dt>
      <dd className="mt-1">
        {value ? <span className="font-mono text-base font-semibold text-text-primary">{fmtDay(value)}</span> : <span className="text-sm text-text-muted">Not known</span>}
        {value && sub && <span className="ml-2 text-xs text-text-secondary">{sub}</span>}
        {note && <span className="mt-0.5 block text-xs text-text-muted">{note}</span>}
      </dd>
    </div>
  );
}

function KeyDatesCard({ c }: { c: Contract }) {
  const tone = STATUS_TONE[c.status] === "risk" ? "risk" : STATUS_TONE[c.status] === "caution" ? "caution" : "signal";
  return (
    <SectionCard title="Key dates" actions={<ContractStatusBadge status={c.status} label={c.status_label} />}>
      <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
        <LookaheadRing start={c.term_start ?? c.start_date} end={c.end_date} notice={c.notice_deadline} tone={tone} />
        <dl className="grid w-full min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <KeyDate
              label="Notice deadline"
              value={c.notice_deadline}
              sub={relDays(c.notice_deadline)}
              emphasis={c.status === "NOTICE_OPEN"}
              note={c.notice_period ? `End date minus ${c.notice_period} notice` : "Needs the end date and the notice period"}
            />
          </div>
          <KeyDate label="End date" value={c.end_date} sub={relDays(c.end_date)} note={c.end_worked_out ? "Worked out from the start date and term length" : c.renewed ? "Moved on by automatic renewal" : undefined} />
          <KeyDate label="Start date" value={c.start_date} />
          <div className="min-w-0 rounded-md bg-surface-2 p-3">
            <dt className="text-xs font-semibold text-text-muted">Renewal</dt>
            <dd className={cn("mt-1 text-sm", c.renewal_type ? "font-semibold text-text-primary" : "text-text-muted")}>{c.renewal_type ? RENEWAL_LABEL[c.renewal_type] : "Not known"}</dd>
          </div>
          <div className="min-w-0 rounded-md bg-surface-2 p-3">
            <dt className="text-xs font-semibold text-text-muted">Contract value</dt>
            <dd className="mt-1 break-words text-sm">
              {c.contract_value ? <span className="font-mono font-semibold text-text-primary">{fmtAmount(c.contract_value)}</span> : <span className="text-text-muted">Not known</span>}
            </dd>
          </div>
        </dl>
      </div>
      {!c.dates_confirmed && c.end_date && (
        <p className="mt-4 flex items-start gap-2 rounded-md bg-caution-tint px-3 py-2 text-sm text-caution">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          These dates use terms nobody has confirmed yet. Confirm them below before relying on them.
        </p>
      )}
    </SectionCard>
  );
}

function DetailsCard({ c, canManage, onSaved }: { c: Contract; canManage: boolean; onSaved: (c: Contract) => void }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(c.title);
  const linked = (): PickedDeal | null => (c.deal ? { id: c.deal.id, reference: c.deal.reference, title: c.deal.title } : null);
  const [deal, setDeal] = useState<PickedDeal | null>(linked());
  const [signers, setSigners] = useState<Ref[]>(c.signers ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!editing) {
      setTitle(c.title);
      setDeal(c.deal ? { id: c.deal.id, reference: c.deal.reference, title: c.deal.title } : null);
      setSigners(c.signers ?? []);
    }
  }, [c, editing]);

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      // the deal picker replaces the typed deal ID; a typed ID is kept until a deal is picked
      const dealChange = (deal?.id ?? null) !== (c.deal_ref ?? null) ? { deal_ref: deal?.id ?? "" } : {};
      onSaved(await updateContract(c.id, { title, ...dealChange, signer_ids: signers.map((s) => s.id) }));
      setEditing(false);
      toast.success("Saved");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SectionCard
      title="Details"
      actions={
        canManage && !editing ? (
          <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
            <Edit2 /> Edit
          </Button>
        ) : undefined
      }
    >
      {editing ? (
        <div className="space-y-3">
          <Field label="Title" htmlFor="cd-title">
            <Input id="cd-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
          </Field>
          <Field label="Deal" htmlFor="cd-deal" hint={!c.deal_ref && c.deal_id ? `Typed before deals existed: ${c.deal_id}. Pick the deal to link it.` : undefined}>
            <DealPicker id="cd-deal" companyId={c.company.id} value={deal} onChange={setDeal} />
          </Field>
          <Field label="Signed by" htmlFor="cd-signers">
            <div className="space-y-2">
              <ul className="flex flex-wrap gap-2">
                {signers.map((s) => (
                  <li key={s.id} className="inline-flex items-center gap-1 rounded-pill bg-surface-2 py-1 pl-3 pr-1 text-sm">
                    {s.name}
                    <button type="button" className="grid h-6 w-6 place-items-center rounded-pill hover:bg-surface-1" aria-label={`Remove ${s.name}`} onClick={() => setSigners((x) => x.filter((y) => y.id !== s.id))}>
                      <X size={14} />
                    </button>
                  </li>
                ))}
              </ul>
              <EntityPicker kind="person" placeholder="Add a person who signed it" onPick={(p) => setSigners((x) => (x.some((y) => y.id === p.id) ? x : [...x, { id: p.id, name: p.name }]))} />
            </div>
          </Field>
          {error && <FormError>{error}</FormError>}
          <div className="flex gap-2">
            <Button onClick={save} disabled={busy || !title.trim()}>
              {busy && <Loader2 className="animate-spin" />} Save
            </Button>
            <Button variant="ghost" onClick={() => setEditing(false)} disabled={busy}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold text-text-muted">Company</dt>
            <dd>
              <Link to={`/admin/companies/${c.company.id}`} className="font-semibold text-signal-text hover:underline">
                {c.company.name || "Company"}
              </Link>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-text-muted">Deal</dt>
            <dd>
              {c.deal?.visible ? (
                <Link to={`/admin/deals/${c.deal.id}`} className="text-signal-text hover:underline">
                  <span className="font-mono">{c.deal.reference}</span> {c.deal.title}
                </Link>
              ) : (
                <span className="font-mono">{c.deal?.reference || c.deal_id || "None"}</span>
              )}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs font-semibold text-text-muted">Signed by</dt>
            <dd>
              {c.signers && c.signers.length > 0
                ? c.signers.map((s, i) => (
                    <span key={s.id}>
                      {i > 0 && ", "}
                      <Link to={`/admin/people/${s.id}`} className="text-signal-text hover:underline">
                        {s.name}
                      </Link>
                    </span>
                  ))
                : "Not recorded"}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs font-semibold text-text-muted">File</dt>
            <dd className="break-all">
              <Link to={`/admin/documents/${c.document_id}`} className="inline-flex items-center gap-1 text-signal-text hover:underline">
                {c.file_name || c.document_title} <ExternalLink size={14} aria-hidden="true" />
              </Link>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-text-muted">Read</dt>
            <dd>
              {c.read_method === "SCAN"
                ? "From scanned pages"
                : c.read_method === "TEXT"
                  ? "From the file's text"
                  : c.read_method === "MANUAL"
                    ? "Not read by AI; terms are entered by hand"
                    : c.stage === "FAILED"
                      ? "Could not be read"
                      : "Not yet"}
              {c.page_count > 0 && `, ${c.page_count} ${c.page_count === 1 ? "page" : "pages"}`}
              {c.read_finished_at && `, ${fmtDay(c.read_finished_at)}`}
            </dd>
          </div>
          {c.file_hash && (
            <div className="min-w-0 sm:col-span-2">
              <dt className="text-xs font-semibold text-text-muted">SHA-256 of the file read</dt>
              <dd className="break-all font-mono text-xs text-text-secondary">{c.file_hash}</dd>
            </div>
          )}
        </dl>
      )}
    </SectionCard>
  );
}

export function ContractDetail() {
  const { id = "" } = useParams();
  const [contract, setContract] = useState<Contract | null>(null);
  const [meta, setMeta] = useState<ContractMeta | null>(null);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [onlyToCheck, setOnlyToCheck] = useState(false);
  const [rereading, setRereading] = useState(false);
  const since = useRef(Date.now());

  const failures = useRef(0);
  const load = useCallback(
    async (poll = false) => {
      try {
        setContract(await getContract(id, poll));
        setError("");
        failures.current = 0;
      } catch (e) {
        failures.current += 1;
        setError(e instanceof Error ? e.message : "Could not load the contract.");
      }
    },
    [id],
  );

  useEffect(() => {
    void load();
    getContractMeta()
      .then(setMeta)
      .catch(() => setMeta(null));
  }, [load]);

  const reading = contract ? isReading(contract.stage) : false;
  // refresh while the file is read; stop after repeated failures and say so
  const [pollStopped, setPollStopped] = useState(false);
  useEffect(() => {
    if (!reading || pollStopped) return;
    const t = setInterval(() => {
      if (failures.current >= 5) {
        setPollStopped(true);
        return;
      }
      void load(true);
    }, POLL_MS);
    return () => clearInterval(t);
  }, [reading, load, pollStopped]);
  useEffect(() => {
    if (contract && !reading) notifyContractsChanged();
  }, [reading]); // eslint-disable-line react-hooks/exhaustive-deps

  const canManage = Boolean(meta?.can_manage);
  const act = (fn: () => Promise<Contract>) => async () => {
    const c = await fn();
    setContract(c);
    notifyContractsChanged();
  };

  const reread = async () => {
    setRereading(true);
    try {
      since.current = Date.now();
      setContract(await rereadContract(id));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not read the file again.");
    } finally {
      setRereading(false);
    }
  };

  const terms = useMemo(() => {
    const all = contract?.terms ?? [];
    return onlyToCheck ? all.filter((t) => t.review === "PENDING") : all;
  }, [contract, onlyToCheck]);

  if (error && !contract) {
    const notFound = /not found/i.test(error);
    return (
      <PageTransition>
        <SectionCard>
          <EmptyState
            icon={<ScrollText size={24} />}
            title={notFound ? "Contract not found" : "The contract could not be loaded"}
            description={notFound ? "It may have been removed, or you may not have access to its document." : error}
            action={notFound ? undefined : { label: "Try again", onAction: () => void load() }}
          />
        </SectionCard>
      </PageTransition>
    );
  }

  const c = contract;
  const failed = c?.stage === "FAILED";
  const pending = c?.pending_count ?? 0;

  return (
    <PageTransition>
      <div className="flex w-full min-w-0 flex-col gap-5">
        <PageHeader
          crumb={
            <Link to="/admin/contracts" className="inline-flex items-center gap-1 font-medium text-signal-text hover:underline">
              <ArrowLeft size={14} /> ContractIQ
            </Link>
          }
          title={<span className="break-words">{c?.title ?? "Contract"}</span>}
          description={c ? `With ${c.company.name || "a company"}${c.deal_id ? ` · Deal ${c.deal_id}` : ""}` : undefined}
          actions={
            c && canManage && meta?.ai_available && (failed || c.newer_version) ? (
              <Button variant="secondary" onClick={reread} disabled={rereading}>
                {rereading ? <Loader2 className="animate-spin" /> : <RefreshCw />} {c.newer_version ? "Read the new version" : "Try reading again"}
              </Button>
            ) : undefined
          }
        />

        {!c ? (
          <SectionCard padded={false}>
            <SectionBody loading>{null}</SectionBody>
          </SectionCard>
        ) : reading ? (
          <>
            <ReadingProgress contract={c} since={since.current} />
            {pollStopped && (
              <p role="alert" className="flex flex-wrap items-center gap-2 rounded-md bg-caution-tint px-4 py-3 text-sm text-caution">
                <AlertTriangle size={16} aria-hidden="true" /> Progress could not be refreshed.
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    failures.current = 0;
                    setPollStopped(false);
                    void load(true);
                  }}
                >
                  Try again
                </Button>
              </p>
            )}
          </>
        ) : (
          <>
            {c.newer_version && (
              <p className="flex items-start gap-2 rounded-md bg-caution-tint px-4 py-3 text-sm text-caution">
                <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />A newer version of this file was uploaded. The terms below were read from an earlier version.
              </p>
            )}
            {failed && (
              <SectionCard title="The file could not be read">
                <p className="text-sm text-text-secondary">{c.stage_message} The contract and its file are saved.</p>
              </SectionCard>
            )}

            <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
              <KeyDatesCard c={c} />
              <DetailsCard c={c} canManage={canManage} onSaved={setContract} />
            </div>

            <ContractSigningCard c={c} onChange={() => void load(true)} />

            <SectionCard
              title="Terms"
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  {(pending > 0 || onlyToCheck) && (
                    <Button size="sm" variant={onlyToCheck ? "secondary" : "ghost"} onClick={() => setOnlyToCheck((x) => !x)} aria-pressed={onlyToCheck}>
                      {onlyToCheck ? "Show all" : `Only to check (${pending})`}
                    </Button>
                  )}
                  {canManage && meta && !adding && (
                    <Button size="sm" variant="secondary" onClick={() => setAdding(true)}>
                      <Plus /> Add a term
                    </Button>
                  )}
                </div>
              }
            >
              {pending > 0 && (
                <p className="mb-4 text-sm text-text-secondary">
                  Check each term against the words it comes from. {c.uncertain_count > 0 && <strong className="text-caution">{c.uncertain_count} need a closer look.</strong>} Confirmed values count instead of the AI's.
                </p>
              )}
              {adding && meta && (
                <div className="mb-5 rounded-md border border-line p-4">
                  <ManualTermForm
                    specs={meta.terms}
                    onCancel={() => setAdding(false)}
                    onAdd={async (t) => {
                      await act(() => addTerm(c.id, t))();
                      toast.success("Term saved");
                    }}
                  />
                </div>
              )}
              {terms.length === 0 ? (
                <EmptyState
                  icon={<ScrollText size={24} />}
                  title={failed ? "Enter the terms by hand" : onlyToCheck ? "Nothing left to check" : "No terms yet"}
                  description={
                    failed
                      ? "Add the start and end dates, the notice period and anything else that matters. Key dates and alerts work from these."
                      : onlyToCheck
                        ? "Every term has been confirmed, corrected or rejected."
                        : "No terms were found in this file. Add them by hand."
                  }
                  action={canManage && !adding ? { label: "Add a term", onAction: () => setAdding(true) } : undefined}
                />
              ) : (
                <ul className="divide-y divide-line">
                  {terms.map((t) => (
                    <TermRow
                      key={t.id}
                      term={t}
                      canManage={canManage}
                      onConfirm={act(() => confirmTerm(c.id, t.id))}
                      onEdit={(v) => act(() => editTerm(c.id, t.id, v))()}
                      onReject={act(() => rejectTerm(c.id, t.id))}
                    />
                  ))}
                </ul>
              )}
            </SectionCard>
          </>
        )}
      </div>
    </PageTransition>
  );
}
