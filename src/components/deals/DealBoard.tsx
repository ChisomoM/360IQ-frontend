import { useCallback, useEffect, useMemo, useState } from "react";
import { DragDropContext, Draggable, Droppable, type DropResult } from "@hello-pangea/dnd";
import { toast } from "sonner";
import { Plus } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SectionBody } from "@/components/shared/SectionBody";
import { DEALS_CHANGED, asGateBlock, asStageChanged, getDealSummary, listDeals, moveDeal, notifyDealsChanged } from "@/lib/api/deals";
import { missingFor, todayISO } from "@/lib/deals";
import { cn } from "@/lib/utils";
import type { Deal, DealFilters, DealMeta, DealSummary, MissingField } from "@/types/deal";
import { CreateDealDialog } from "./CreateDealDialog";
import { DealCard } from "./DealCard";
import { MoveDialog } from "./MoveDialog";
import { WonContractPrompt } from "./WonContractPrompt";

/** Won and Lost columns show deals closed in this many days. */
const CLOSED_DAYS = 90;

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return todayISO(d);
}

/**
 * The pipeline board: a column per open stage, then Won and Lost, each headed by
 * its count and approximate total. Desktop: drag a card to move it. Phone: one
 * column at a time with a stage switcher and a Move button on each card.
 */
export function DealBoard({ meta, filters, canAddContract }: { meta: DealMeta; filters: DealFilters; canAddContract: boolean }) {
  const [deals, setDeals] = useState<Deal[] | null>(null);
  const [openSum, setOpenSum] = useState<DealSummary | null>(null);
  const [closedSum, setClosedSum] = useState<DealSummary | null>(null);
  const [error, setError] = useState("");
  const [column, setColumn] = useState(meta.stages[0]?.id ?? "");
  const [moving, setMoving] = useState<{ deal: Deal; target?: string; missing?: MissingField[] } | null>(null);
  const [won, setWon] = useState<Deal | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const canManage = meta.can.manage;

  // the board ignores status and sort: it always shows open deals and recently closed ones
  const base = useMemo(() => {
    const f: DealFilters = { ...filters };
    delete f.status;
    delete f.sort;
    delete f.page;
    return f;
  }, [filters]);

  const load = useCallback(async () => {
    try {
      const since = daysAgo(CLOSED_DAYS);
      const [open, wonPage, lostPage, s1, s2] = await Promise.all([
        listDeals({ ...base, status: "open", page_size: "200", sort: "-updated" }),
        listDeals({ ...base, status: "won", close_from: since, page_size: "100", sort: "-close" }),
        listDeals({ ...base, status: "lost", close_from: since, page_size: "100", sort: "-close" }),
        getDealSummary({ ...base, status: "open" }),
        getDealSummary({ ...base, close_from: since }),
      ]);
      setDeals([...open.items, ...wonPage.items, ...lostPage.items]);
      setOpenSum(s1);
      setClosedSum(s2);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the board.");
      setDeals((d) => d ?? []);
    }
  }, [base]);

  useEffect(() => {
    void load();
    window.addEventListener(DEALS_CHANGED, load);
    return () => window.removeEventListener(DEALS_CHANGED, load);
  }, [load]);

  const byStage = useMemo(() => {
    const m: Record<string, Deal[]> = {};
    meta.stages.forEach((s) => (m[s.id] = []));
    (deals ?? []).forEach((d) => (m[d.stage.id] ??= []).push(d));
    return m;
  }, [deals, meta.stages]);

  const head = (stageId: string, kind: string) => {
    const sum = kind === "OPEN" ? openSum : closedSum;
    return sum?.by_stage.find((s) => s.stage_id === stageId);
  };

  const afterMove = (d: Deal) => {
    if (d.status === "won") setWon(d);
  };

  // a drop on another column: move straight away when nothing is missing, else open the missing-fields panel
  const onDragEnd = async (r: DropResult) => {
    if (!r.destination || r.destination.droppableId === r.source.droppableId) return;
    const deal = deals?.find((d) => d.id === r.draggableId);
    const target = meta.stages.find((s) => s.id === r.destination!.droppableId);
    if (!deal || !target) return;
    const missing = missingFor(deal, target, meta);
    if (target.kind !== "OPEN" || missing.length > 0) {
      setMoving({ deal, target: target.id, missing: target.kind === "OPEN" ? missing : undefined });
      return;
    }
    // show the card in its new column while the server answers
    setDeals((all) => all?.map((d) => (d.id === deal.id ? { ...d, stage: { ...d.stage, id: target.id, name: target.name } } : d)) ?? all);
    try {
      await moveDeal(deal.id, { stage_id: target.id, from_stage_id: deal.stage.id });
      toast.success(`${deal.reference} moved to ${target.name}.`);
      notifyDealsChanged();
    } catch (e) {
      const gate = asGateBlock(e);
      const stale = asStageChanged(e);
      await load();
      if (gate) setMoving({ deal, target: target.id, missing: gate.missing });
      else if (stale) toast.error(`${deal.reference} was moved to ${stale.stage.name} by someone else. Nothing was changed.`);
      else toast.error(e instanceof Error ? e.message : "The deal could not be moved.");
    }
  };

  const columnView = (stageId: string, mobile: boolean) => {
    const stage = meta.stages.find((s) => s.id === stageId);
    if (!stage) return null;
    const h = head(stage.id, stage.kind);
    const list = byStage[stage.id] ?? [];
    return (
      <section key={stage.id} aria-label={stage.name} className={cn("flex min-w-0 flex-col rounded-lg bg-surface-2 p-2", !mobile && "w-72 shrink-0")}>
        <header className="flex items-start justify-between gap-2 px-1 pb-2">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-text-primary">{stage.name}</h3>
            <p className="text-xs text-text-muted">
              <span className="font-mono">{h?.count ?? list.length}</span> {h?.count === 1 ? "deal" : "deals"}
              {h?.total_display ? (
                <>
                  {" · "}
                  <span className="font-mono" title="Approximate, in the base currency">
                    ≈ {h.total_display}
                  </span>
                </>
              ) : null}
            </p>
          </div>
          {canManage && stage.kind === "OPEN" && (
            <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Add a deal in ${stage.name}`} onClick={() => setAdding(stage.id)}>
              <Plus />
            </Button>
          )}
        </header>
        {mobile ? (
          <div className="flex min-h-24 flex-col gap-2 p-1">
            {list.map((d) => (
              <DealCard key={d.id} deal={d} onMove={canManage ? (deal) => setMoving({ deal }) : undefined} />
            ))}
            {list.length === 0 && <p className="px-2 py-4 text-center text-xs text-text-muted">No deals</p>}
          </div>
        ) : (
        <Droppable droppableId={stage.id} isDropDisabled={!canManage}>
          {(p, snap) => (
            <div ref={p.innerRef} {...p.droppableProps} className={cn("flex min-h-24 flex-1 flex-col gap-2 rounded-md p-1", snap.isDraggingOver && "bg-signal-tint")}>
              {list.map((d, i) => (
                <Draggable key={d.id} draggableId={d.id} index={i} isDragDisabled={!canManage}>
                  {(dp) => (
                    <div ref={dp.innerRef} {...dp.draggableProps} {...dp.dragHandleProps}>
                      <DealCard deal={d} onMove={canManage ? (deal) => setMoving({ deal }) : undefined} />
                    </div>
                  )}
                </Draggable>
              ))}
              {p.placeholder}
              {list.length === 0 && <p className="px-2 py-4 text-center text-xs text-text-muted">No deals</p>}
            </div>
          )}
        </Droppable>
        )}
      </section>
    );
  };

  return (
    <SectionBody loading={deals === null} error={error || undefined} onRetry={load}>
      {/* phone: one column at a time, moved with the Move button */}
      <div className="space-y-3 md:hidden">
          <Select value={column} onValueChange={setColumn}>
            <SelectTrigger aria-label="Stage">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {meta.stages.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name} ({head(s.id, s.kind)?.count ?? byStage[s.id]?.length ?? 0})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {columnView(column, true)}
      </div>
      {/* desktop: every column, scrolling sideways inside the board only; drag a card to move it */}
      <DragDropContext onDragEnd={(r) => void onDragEnd(r)}>
        <div className="hidden gap-3 overflow-x-auto pb-2 md:flex">{meta.stages.map((s) => columnView(s.id, false))}</div>
      </DragDropContext>
      <p className="mt-2 text-xs text-text-muted">
        Won and Lost show deals closed in the last {CLOSED_DAYS} days. Totals are approximate, in {meta.base_currency}.
      </p>
      {moving && (
        <MoveDialog
          open
          onOpenChange={(o) => !o && setMoving(null)}
          deal={moving.deal}
          meta={meta}
          targetId={moving.target}
          missing={moving.missing}
          onMoved={afterMove}
          onStale={() => void load()}
        />
      )}
      <CreateDealDialog open={adding !== null} onOpenChange={(o) => !o && setAdding(null)} source="BOARD" stageId={adding ?? undefined} onCreated={() => void load()} />
      <WonContractPrompt deal={won} onClose={() => setWon(null)} canAdd={canAddContract} />
    </SectionBody>
  );
}
