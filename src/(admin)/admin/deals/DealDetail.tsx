import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { AlertTriangle, ArrowRightLeft, CheckCircle, Edit2, History, Link2, Loader2, Plus, ScrollText, ShieldAlert, Star, Trash2, X } from "@/components/icons";
import { PageTransition } from "@/components/PageTransition";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionBody } from "@/components/shared/SectionBody";
import { SectionCard } from "@/components/shared/SectionCard";
import { Field, FormError } from "@/components/profiles/formParts";
import { EntityPicker } from "@/components/profiles/EntityPicker";
import { Timeline } from "@/components/profiles/Timeline";
import { labelOf } from "@/components/profiles/ui";
import { AddContractDialog } from "@/components/contracts/AddContractDialog";
import { DealFlags, DealStatusBadge } from "@/components/deals/DealStatusBadge";
import { MoveDialog } from "@/components/deals/MoveDialog";
import { WonContractPrompt } from "@/components/deals/WonContractPrompt";
import { useDealMeta } from "@/components/deals/useDealMeta";
import {
  addCommitteeMember,
  asGateBlock,
  deleteDeal,
  getDeal,
  notifyDealsChanged,
  removeCommitteeMember,
  updateCommitteeMember,
  updateDeal,
} from "@/lib/api/deals";
import { notifyContractsChanged, updateContract } from "@/lib/api/contracts";
import { fmtDay } from "@/lib/contracts";
import { amountInput, daysLabel, parseAmount } from "@/lib/deals";
import { formatDateTime } from "@/lib/format";
import { useAuth } from "@/lib/context/useAuth";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import type { DealDetail as Detail, DealFields } from "@/types/deal";

function Fact({ label, children, mono }: { label: string; children: ReactNode; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-text-muted">{label}</dt>
      <dd className={`break-words text-sm text-text-primary ${mono ? "font-mono" : ""}`}>{children}</dd>
    </div>
  );
}

const None = ({ text = "Not set" }: { text?: string }) => <span className="font-sans text-text-muted">{text}</span>;

/** One deal: what it needs to move forward, its facts, buying committee, contracts, stage history and timeline. */
export function DealDetail() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { meta } = useDealMeta();
  const [deal, setDeal] = useState<Detail | null>(null);
  const [error, setError] = useState("");
  const [moveTo, setMoveTo] = useState<{ target?: string } | null>(null);
  const [editing, setEditing] = useState(false);
  const [won, setWon] = useState<Detail | null>(null);
  const [addingContract, setAddingContract] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [timelineKey, setTimelineKey] = useState(0);
  const canAddContract = hasPermission(user, PERMISSIONS["contracts.manage"]) && hasPermission(user, PERMISSIONS["documents.create"]);

  const load = useCallback(
    async (poll = false) => {
      try {
        setDeal(await getDeal(id, poll));
        setError("");
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not load the deal.");
      }
    },
    [id],
  );
  useEffect(() => {
    void load();
  }, [load]);

  const changed = (d: Detail) => {
    setDeal(d);
    setTimelineKey((k) => k + 1);
  };

  if (!deal) {
    return (
      <PageTransition>
        <SectionCard>
          <SectionBody loading={!error} error={error || undefined} onRetry={() => void load()}>
            {null}
          </SectionBody>
        </SectionCard>
      </PageTransition>
    );
  }

  const next = deal.next_stage;
  const lastHistory = deal.history[deal.history.length - 1];
  return (
    <PageTransition>
      <div className="flex w-full min-w-0 flex-col gap-5">
        <PageHeader
          crumb={
            <Link to="/admin/deals" className="hover:underline">
              Deals
            </Link>
          }
          title={deal.title}
          description={
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-mono">{deal.reference}</span>
              <DealStatusBadge status={deal.status} />
              <span>
                {deal.stage.name}, {daysLabel(deal.days_in_stage)}
                {deal.expected_days && deal.status === "open" ? ` of ${deal.expected_days} expected` : ""}
              </span>
              <DealFlags overdue={deal.next_step_overdue} stuck={deal.stuck} />
            </span>
          }
          actions={
            deal.can.move && (
              <>
                <Button variant="secondary" onClick={() => setEditing(true)}>
                  <Edit2 /> Edit
                </Button>
                <Button onClick={() => setMoveTo({})}>
                  <ArrowRightLeft /> Move
                </Button>
              </>
            )
          }
        />

        {/* what is missing to move forward */}
        {deal.status === "open" && next && (
          <SectionCard
            title={next.missing.length ? `What ${next.name} needs` : `Ready for ${next.name}`}
            actions={
              deal.can.move && (
                <Button size="sm" onClick={() => setMoveTo({ target: next.id })}>
                  {next.missing.length ? "Fill in and move" : `Move to ${next.name}`}
                </Button>
              )
            }
          >
            {next.missing.length ? (
              <ul className="space-y-1.5">
                {next.missing.map((m) => (
                  <li key={m.field} className="flex items-center gap-2 text-sm text-text-primary">
                    <AlertTriangle size={16} className="shrink-0 text-caution" /> {m.label}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex items-center gap-2 text-sm text-text-secondary">
                <CheckCircle size={16} className="text-positive" /> Everything {next.name} asks for is filled in.
              </p>
            )}
            {deal.gates.some((g) => g.stage_id !== next.id && g.kind === "OPEN" && g.missing.length > 0) && (
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer text-signal-text">What other stages need</summary>
                <ul className="mt-2 space-y-1 text-text-secondary">
                  {deal.gates
                    .filter((g) => g.stage_id !== next.id && g.missing.length > 0)
                    .map((g) => (
                      <li key={g.stage_id}>
                        <span className="font-semibold text-text-primary">{g.name}:</span> {g.missing.map((m) => m.label).join(", ")}
                      </li>
                    ))}
                </ul>
              </details>
            )}
          </SectionCard>
        )}
        {deal.status === "won" && deal.contracts.length === 0 && deal.can.add_contract && canAddContract && (
          <SectionCard title="Add the contract" actions={<Button size="sm" onClick={() => setAddingContract(true)}><ScrollText /> Add contract</Button>}>
            <p className="text-sm text-text-secondary">This deal is won. Add the contract so its terms and renewal dates are tracked against it.</p>
          </SectionCard>
        )}

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
          <div className="flex min-w-0 flex-col gap-5">
            <SectionCard title="Deal">
              <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Fact label="Company">
                  <Link className="text-signal-text hover:underline" to={`/admin/companies/${deal.company.id}`}>
                    {deal.company.name}
                  </Link>
                </Fact>
                <Fact label="Value" mono>
                  {deal.amount_display || <None />}
                  {deal.base_amount_display && deal.currency !== meta?.base_currency && (
                    <span className="block text-xs text-text-muted">≈ {deal.base_amount_display}{deal.status === "open" ? " at today's rate" : " at the close date's rate"}</span>
                  )}
                </Fact>
                <Fact label="Main contact">
                  {deal.main_contact ? (
                    <Link className="text-signal-text hover:underline" to={`/admin/people/${deal.main_contact.id}`}>
                      {deal.main_contact.name}
                    </Link>
                  ) : (
                    <None />
                  )}
                </Fact>
                <Fact label="Owner">{deal.owner.name}</Fact>
                <Fact label="Expected close date">{fmtDay(deal.expected_close_date) || <None />}</Fact>
                <Fact label="Close date">{fmtDay(deal.close_date) || <None text={deal.status === "open" ? "Open" : "Not set"} />}</Fact>
                <Fact label="Next step">
                  {deal.next_step || <None />}
                  {deal.next_step_date && (
                    <span className={`block text-xs ${deal.next_step_overdue ? "font-semibold text-caution" : "text-text-muted"}`}>
                      {deal.next_step_overdue ? "Overdue since " : "By "}
                      {fmtDay(deal.next_step_date)}
                    </span>
                  )}
                </Fact>
                <Fact label="Competitors">{deal.competitors.length ? deal.competitors.join(", ") : <None text="None recorded" />}</Fact>
                <Fact label="Lead source">
                  {deal.lead_source || <None />}
                  {deal.lead_capture_id && (
                    <Link className="block text-xs text-signal-text hover:underline" to={`/admin/capture/${deal.lead_capture_id}`}>
                      Open the captured lead
                    </Link>
                  )}
                </Fact>
                <Fact label="Age">
                  {daysLabel(deal.age_days)}, since {fmtDay(deal.created_at)}
                </Fact>
                {deal.external_ref && (
                  <Fact label="Reference in the old system" mono>
                    {deal.external_ref}
                  </Fact>
                )}
                {deal.status === "lost" && (
                  <Fact label="Loss reason">
                    {deal.loss_reason?.label ?? <None />}
                    {deal.loss_note && <span className="block text-xs text-text-muted">{deal.loss_note}</span>}
                  </Fact>
                )}
              </dl>
            </SectionCard>

            <Committee deal={deal} onChanged={changed} />

            <Timeline entity="deal" id={deal.id} canManage={deal.can.edit} kinds={["NOTE", "CALL", "MEETING", "EMAIL"]} reloadKey={timelineKey} />
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            <Contracts deal={deal} canAdd={canAddContract && deal.can.add_contract} onAdd={() => setAddingContract(true)} onLinked={() => void load(true)} />

            <SectionCard title="Stage history">
              <ol className="space-y-3">
                {[...deal.history].reverse().map((h) => (
                  <li key={h.id} className="flex gap-3 text-sm">
                    <History size={16} className="mt-0.5 shrink-0 text-text-muted" />
                    <div className="min-w-0">
                      <p className="text-text-primary">
                        {h.from_stage ? (
                          <>
                            {h.from_stage.name} → <span className="font-semibold">{h.to_stage.name}</span>
                          </>
                        ) : (
                          <>
                            Created in <span className="font-semibold">{h.to_stage.name}</span>
                          </>
                        )}
                      </p>
                      <p className="text-xs text-text-muted">
                        <span className="font-mono">{formatDateTime(h.moved_at)}</span> · {h.system ? `the system (${h.note.toLowerCase()})` : h.moved_by || "Unknown"} ·{" "}
                        {h === lastHistory ? `${daysLabel(h.days_in_stage)} so far` : daysLabel(h.days_in_stage)}
                        {h.amount_display && (
                          <>
                            {" "}
                            · <span className="font-mono">{h.amount_display}</span>
                          </>
                        )}
                      </p>
                      {h.override && (
                        <p className="mt-1 flex items-start gap-1.5 rounded-md bg-caution-tint px-2 py-1 text-xs text-caution">
                          <ShieldAlert size={14} className="mt-0.5 shrink-0" />
                          <span className="min-w-0 break-words">
                            Moved past the gate without {h.missing_fields.map((f) => meta?.gate_fields.find((g) => g.code === f)?.label ?? f).join(", ")}. Reason: {h.override_reason}
                          </span>
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </SectionCard>

            {deal.can.edit && (
              <Button variant="ghost" className="self-start text-risk" onClick={() => setConfirmDelete(true)}>
                <Trash2 /> Delete this deal
              </Button>
            )}
          </div>
        </div>
      </div>

      {moveTo && (
        <MoveDialog
          open
          onOpenChange={(o) => !o && setMoveTo(null)}
          deal={deal}
          meta={meta}
          targetId={moveTo.target}
          onMoved={(d) => {
            changed(d);
            if (d.status === "won" && d.contracts.length === 0) setWon(d);
          }}
          onStale={changed}
        />
      )}
      <EditDeal open={editing} onOpenChange={setEditing} deal={deal} currencies={meta?.currencies ?? ["ZMW"]} reasons={meta?.loss_reasons ?? []} onSaved={changed} />
      <WonContractPrompt deal={won} onClose={() => (setWon(null), void load(true))} canAdd={canAddContract && deal.can.add_contract} />
      <AddContractDialog
        open={addingContract}
        onOpenChange={setAddingContract}
        company={deal.company}
        deal={{ id: deal.id, reference: deal.reference, title: deal.title }}
        onDone={(cid) => navigate(`/admin/contracts/${cid}`)}
      />
      <DeleteDeal open={confirmDelete} onOpenChange={setConfirmDelete} deal={deal} onDeleted={() => navigate("/admin/deals")} />
    </PageTransition>
  );
}

// ─── buying committee ────────────────────────────────────────────────────────

function Committee({ deal, onChanged }: { deal: Detail; onChanged: (d: Detail) => void }) {
  const { meta } = useDealMeta();
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState("");
  const run = async (key: string, fn: () => Promise<Detail>) => {
    setBusy(key);
    try {
      onChanged(await fn());
      notifyDealsChanged();
    } catch (e) {
      const gate = asGateBlock(e);
      toast.error(gate ? `${gate.stage.name} needs a main contact. Make someone else main first.` : e instanceof Error ? e.message : "That did not work.");
    } finally {
      setBusy("");
    }
  };
  return (
    <SectionCard
      title="Buying committee"
      actions={
        deal.can.edit && (
          <Button size="sm" variant="secondary" onClick={() => setAdding((a) => !a)}>
            {adding ? <X /> : <Plus />} {adding ? "Close" : "Add person"}
          </Button>
        )
      }
    >
      {adding && (
        <div className="mb-4">
          <EntityPicker
            kind="person"
            autoFocus
            excludeId={undefined}
            onPick={(p) => {
              setAdding(false);
              void run("add", () => addCommitteeMember(deal.id, { contact_id: p.id, is_main: deal.committee.length === 0 }));
            }}
          />
        </div>
      )}
      {deal.committee.length === 0 ? (
        <p className="text-sm text-text-muted">No one yet. Add the people involved in the decision, and mark one as the main contact.</p>
      ) : (
        <ul className="divide-y divide-line">
          {deal.committee.map((m) => (
            <li key={m.contact_id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <Link to={`/admin/people/${m.contact_id}`} className="font-semibold text-text-primary hover:underline">
                  {m.name}
                </Link>
                {m.is_main && (
                  <span className="ml-2 inline-flex items-center gap-1 text-xs font-semibold text-signal-text">
                    <Star size={12} /> Main contact
                  </span>
                )}
                <p className="truncate text-xs text-text-muted">{[m.job_title, m.company, m.email, m.phone].filter(Boolean).join(" · ")}</p>
              </div>
              {deal.can.edit ? (
                <div className="flex items-center gap-1">
                  <Select value={m.role} onValueChange={(v) => void run(m.contact_id, () => updateCommitteeMember(deal.id, m.contact_id, { role: v }))}>
                    <SelectTrigger className="h-8 w-40 text-xs" aria-label={`Role of ${m.name}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(meta?.buying_roles ?? [m.role]).map((r) => (
                        <SelectItem key={r} value={r}>
                          {labelOf(r)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {!m.is_main && (
                    <Button variant="ghost" size="sm" disabled={!!busy} onClick={() => void run(m.contact_id, () => updateCommitteeMember(deal.id, m.contact_id, { is_main: true }))}>
                      Make main
                    </Button>
                  )}
                  <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Remove ${m.name}`} disabled={!!busy} onClick={() => void run(m.contact_id, () => removeCommitteeMember(deal.id, m.contact_id))}>
                    {busy === m.contact_id ? <Loader2 className="animate-spin" /> : <X />}
                  </Button>
                </div>
              ) : (
                <span className="text-xs text-text-secondary">{labelOf(m.role)}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}

// ─── contracts ───────────────────────────────────────────────────────────────

function Contracts({ deal, canAdd, onAdd, onLinked }: { deal: Detail; canAdd: boolean; onAdd: () => void; onLinked: () => void }) {
  const [busy, setBusy] = useState("");
  const link = async (contractId: string) => {
    setBusy(contractId);
    try {
      await updateContract(contractId, { deal_ref: deal.id });
      notifyContractsChanged();
      toast.success(`Linked to ${deal.reference}.`);
      onLinked();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The contract could not be linked.");
    } finally {
      setBusy("");
    }
  };
  return (
    <SectionCard title="Contracts" actions={canAdd && <Button size="sm" variant="secondary" onClick={onAdd}><Plus /> Add contract</Button>}>
      {deal.contracts.length === 0 ? (
        <p className="text-sm text-text-muted">No contract is linked to this deal.</p>
      ) : (
        <ul className="space-y-2">
          {deal.contracts.map((c) => (
            <li key={c.id} className="flex items-center gap-2 text-sm">
              <ScrollText size={16} className="shrink-0 text-text-muted" />
              <Link to={`/admin/contracts/${c.id}`} className="min-w-0 flex-1 truncate font-semibold text-signal-text hover:underline">
                {c.title}
              </Link>
              {c.end_date && <span className="shrink-0 text-xs text-text-muted">ends {fmtDay(c.end_date)}</span>}
            </li>
          ))}
        </ul>
      )}
      {deal.unlinked_contracts.length > 0 && (
        <div className="mt-4 border-t border-line pt-3">
          <p className="text-xs font-semibold text-text-muted">Contracts for this company not linked to a deal</p>
          <ul className="mt-2 space-y-2">
            {deal.unlinked_contracts.map((c) => (
              <li key={c.id} className="flex items-center gap-2 text-sm">
                <Link to={`/admin/contracts/${c.id}`} className="min-w-0 flex-1 truncate hover:underline">
                  {c.title}
                  {c.deal_id && <span className="ml-1 font-mono text-xs text-text-muted">({c.deal_id})</span>}
                </Link>
                {deal.can.link_contracts && (
                  <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => void link(c.id)}>
                    {busy === c.id ? <Loader2 className="animate-spin" /> : <Link2 />} Link
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </SectionCard>
  );
}

// ─── edit and delete ─────────────────────────────────────────────────────────

function EditDeal({
  open,
  onOpenChange,
  deal,
  currencies,
  reasons,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  deal: Detail;
  currencies: string[];
  reasons: { id: string; label: string; archived: boolean }[];
  onSaved: (d: Detail) => void;
}) {
  const [f, setF] = useState({ title: "", amount: "", currency: "ZMW", expected: "", close: "", nextStep: "", nextStepDate: "", competitors: "", leadSource: "", externalRef: "", lossReason: "", lossNote: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!open) return;
    setError("");
    setF({
      title: deal.title,
      amount: amountInput(deal.amount),
      currency: deal.currency,
      expected: deal.expected_close_date ?? "",
      close: deal.close_date ?? "",
      nextStep: deal.next_step,
      nextStepDate: deal.next_step_date ?? "",
      competitors: deal.competitors.join(", "),
      leadSource: deal.lead_source,
      externalRef: deal.external_ref,
      lossReason: deal.loss_reason?.id ?? "",
      lossNote: deal.loss_note,
    });
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));

  const save = async () => {
    setError("");
    const body: DealFields = {
      title: f.title.trim(),
      expected_close_date: f.expected || null,
      next_step: f.nextStep.trim(),
      next_step_date: f.nextStepDate || null,
      competitors: f.competitors.split(",").map((s) => s.trim()).filter(Boolean),
      lead_source: f.leadSource.trim(),
      external_ref: f.externalRef.trim(),
    };
    if (deal.status !== "open") body.close_date = f.close || null;
    if (deal.can.view_value) {
      const v = parseAmount(f.amount);
      if (Number.isNaN(v)) {
        setError("Enter the value as a number, with at most two decimals.");
        return;
      }
      body.amount = v;
      body.currency = f.currency;
    }
    if (deal.status === "lost") {
      body.loss_reason_id = f.lossReason || null;
      body.loss_note = f.lossNote.trim();
    }
    setBusy(true);
    try {
      const d = await updateDeal(deal.id, body);
      notifyDealsChanged();
      toast.success("Saved.");
      onOpenChange(false);
      onSaved(d);
    } catch (e) {
      const gate = asGateBlock(e);
      setError(gate ? `${gate.stage.name} needs ${gate.missing.map((m) => m.label).join(", ")}, so it cannot be cleared.` : e instanceof Error ? e.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="max-h-[92vh] w-[calc(100%-1rem)] max-w-lg overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>Edit {deal.reference}</DialogTitle>
          <DialogDescription>The stage changes only through Move, so its history stays complete.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Title" htmlFor="ed-title" className="sm:col-span-2">
            <Input id="ed-title" value={f.title} maxLength={200} onChange={(e) => set("title", e.target.value)} />
          </Field>
          {deal.can.view_value && (
            <Field label="Value" htmlFor="ed-amount" className="sm:col-span-2">
              <div className="flex gap-2">
                <Select value={f.currency} onValueChange={(v) => set("currency", v)}>
                  <SelectTrigger className="w-24 shrink-0 font-mono" aria-label="Currency">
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
                <Input id="ed-amount" inputMode="decimal" className="font-mono" value={f.amount} onChange={(e) => set("amount", e.target.value)} />
              </div>
            </Field>
          )}
          <Field label="Expected close date" htmlFor="ed-exp">
            <Input id="ed-exp" type="date" value={f.expected} onChange={(e) => set("expected", e.target.value)} />
          </Field>
          {deal.status !== "open" && (
            <Field label="Close date" htmlFor="ed-close">
              <Input id="ed-close" type="date" value={f.close} onChange={(e) => set("close", e.target.value)} />
            </Field>
          )}
          <Field label="Next step" htmlFor="ed-ns" className="sm:col-span-2">
            <Input id="ed-ns" value={f.nextStep} maxLength={500} onChange={(e) => set("nextStep", e.target.value)} />
          </Field>
          <Field label="Next step date" htmlFor="ed-nsd">
            <Input id="ed-nsd" type="date" value={f.nextStepDate} onChange={(e) => set("nextStepDate", e.target.value)} />
          </Field>
          <Field label="Lead source" htmlFor="ed-ls">
            <Input id="ed-ls" value={f.leadSource} maxLength={120} onChange={(e) => set("leadSource", e.target.value)} />
          </Field>
          <Field label="Competitors" htmlFor="ed-comp" className="sm:col-span-2" hint="Separate names with commas.">
            <Input id="ed-comp" value={f.competitors} onChange={(e) => set("competitors", e.target.value)} />
          </Field>
          <Field label="Reference in an old system (optional)" htmlFor="ed-ext" className="sm:col-span-2" hint="Contracts typed with this ID, for the same company, are linked to this deal.">
            <Input id="ed-ext" className="font-mono" value={f.externalRef} maxLength={64} onChange={(e) => set("externalRef", e.target.value)} placeholder="CRM-88" />
          </Field>
          {deal.status === "lost" && (
            <>
              <Field label="Loss reason" htmlFor="ed-lr" className="sm:col-span-2">
                <Select value={f.lossReason} onValueChange={(v) => set("lossReason", v)}>
                  <SelectTrigger id="ed-lr">
                    <SelectValue placeholder="Choose a reason" />
                  </SelectTrigger>
                  <SelectContent>
                    {reasons
                      .filter((r) => !r.archived || r.id === f.lossReason)
                      .map((r) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.label}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Note on the loss" htmlFor="ed-ln" className="sm:col-span-2">
                <Textarea id="ed-ln" rows={2} value={f.lossNote} onChange={(e) => set("lossNote", e.target.value)} />
              </Field>
            </>
          )}
        </div>
        {error && <FormError>{error}</FormError>}
        <DialogFooter className="gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={() => void save()} disabled={busy || !f.title.trim()}>
            {busy && <Loader2 className="animate-spin" />} Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeleteDeal({ open, onOpenChange, deal, onDeleted }: { open: boolean; onOpenChange: (o: boolean) => void; deal: Detail; onDeleted: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const blocked = deal.status === "won" && deal.contracts.length > 0;
  const go = async () => {
    setBusy(true);
    setError("");
    try {
      await deleteDeal(deal.id);
      notifyDealsChanged();
      toast.success(`${deal.reference} deleted.`);
      onDeleted();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete the deal.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="w-[calc(100%-1rem)] max-w-md p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>Delete {deal.reference}?</DialogTitle>
          <DialogDescription>
            {blocked
              ? "A won deal with a linked contract cannot be deleted."
              : "The deal leaves every list, its won-deal signals are removed and its timeline entries are hidden. Its stage history is kept for the audit."}
          </DialogDescription>
        </DialogHeader>
        {error && <FormError>{error}</FormError>}
        <DialogFooter className="gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={busy}>
            Keep it
          </Button>
          {!blocked && (
            <Button variant="danger" onClick={() => void go()} disabled={busy}>
              {busy && <Loader2 className="animate-spin" />} Delete
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
