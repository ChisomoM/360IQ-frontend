import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AlertTriangle, Handshake, LayoutGrid, List, Plus, Search, Settings } from "@/components/icons";
import { PageTransition } from "@/components/PageTransition";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/shared/EmptyState";
import { KpiTile } from "@/components/shared/KpiTile";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionBody } from "@/components/shared/SectionBody";
import { SectionCard } from "@/components/shared/SectionCard";
import { DataTablePagination } from "@/components/shared/DataTablePagination";
import { Field } from "@/components/profiles/formParts";
import { CreateDealDialog } from "@/components/deals/CreateDealDialog";
import { DealBoard } from "@/components/deals/DealBoard";
import { DealCard } from "@/components/deals/DealCard";
import { DealFlags, DealStatusBadge } from "@/components/deals/DealStatusBadge";
import { MoveDialog } from "@/components/deals/MoveDialog";
import { WonContractPrompt } from "@/components/deals/WonContractPrompt";
import { useDealMeta } from "@/components/deals/useDealMeta";
import { DEALS_CHANGED, getDealSummary, listDeals } from "@/lib/api/deals";
import { fmtDay } from "@/lib/contracts";
import { daysLabel } from "@/lib/deals";
import { useAuth } from "@/lib/context/useAuth";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import type { Deal, DealFilters, DealPage, DealSummary } from "@/types/deal";

const ALL = "ALL";
const PAGE_SIZE = 25;
const FILTER_KEYS = ["q", "stage_id", "status", "owner_id", "currency", "min_value", "max_value", "close_from", "close_to", "overdue", "stuck", "sort"] as const;

/** Deals: a list with search and filters, and the pipeline board. Mobile first. */
export function DealsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { meta, error: metaError, reload: reloadMeta } = useDealMeta();
  const [params, setParams] = useSearchParams();
  const view = params.get("view") === "board" ? "board" : "list";
  const page = Math.max(1, Number(params.get("page") ?? "1") || 1);
  const [q, setQ] = useState(params.get("q") ?? "");
  const [data, setData] = useState<DealPage | null>(null);
  const [summary, setSummary] = useState<DealSummary | null>(null);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [moving, setMoving] = useState<Deal | null>(null);
  const [won, setWon] = useState<Deal | null>(null);
  const canAddContract = hasPermission(user, PERMISSIONS["contracts.manage"]) && hasPermission(user, PERMISSIONS["documents.create"]);

  const filters = useMemo(() => {
    const f: DealFilters = {};
    FILTER_KEYS.forEach((k) => {
      const v = params.get(k);
      if (v) f[k] = v;
    });
    return f;
  }, [params]);

  const setParam = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (!v || v === ALL) next.delete(k);
    else next.set(k, v);
    if (k !== "page") next.delete("page");
    setParams(next, { replace: true });
  };

  // search as you type, without a request per key
  useEffect(() => {
    const t = setTimeout(() => {
      if ((params.get("q") ?? "") !== q.trim()) setParam("q", q.trim());
    }, 300);
    return () => clearTimeout(t);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const load = useCallback(async () => {
    try {
      const [p, s] = await Promise.all([
        view === "list" ? listDeals({ ...filters, page: String(page), page_size: String(PAGE_SIZE) }) : Promise.resolve(null),
        getDealSummary(filters),
      ]);
      if (p) setData(p);
      setSummary(s);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load deals.");
      setData((d) => d ?? { items: [], total: 0, page: 1, page_size: PAGE_SIZE });
    }
  }, [filters, page, view]);

  useEffect(() => {
    void load();
    window.addEventListener(DEALS_CHANGED, load);
    return () => window.removeEventListener(DEALS_CHANGED, load);
  }, [load]);

  const filtered = FILTER_KEYS.some((k) => k !== "sort" && params.get(k));
  const canValue = meta?.can.view_value !== false;
  const masked = summary?.value_masked;

  return (
    <PageTransition>
      <div className="flex w-full min-w-0 flex-col gap-5">
        <PageHeader
          title="Deals"
          description="Every opportunity, its stage, value and what it needs to move forward."
          actions={
            <>
              {meta?.can.configure && (
                <Button variant="secondary" asChild>
                  <Link to="/admin/deals/settings">
                    <Settings /> Stages and rates
                  </Link>
                </Button>
              )}
              {meta?.can.manage && (
                <Button onClick={() => setAdding(true)}>
                  <Plus /> Add deal
                </Button>
              )}
            </>
          }
        />

        {metaError && (
          <SectionCard>
            <SectionBody error={metaError} onRetry={reloadMeta}>
              {null}
            </SectionBody>
          </SectionCard>
        )}

        {summary && (
          // phones: one compact row, so the board or list starts on the first screen
          <div className="grid grid-cols-3 divide-x divide-line rounded-lg border border-line sm:hidden">
            {([
              ["Open", summary.open, "open"],
              ["Won", summary.won, "won"],
              ["Lost", summary.lost, "lost"],
            ] as const).map(([label, t, status]) => (
              <button
                key={status}
                type="button"
                className="min-h-[56px] px-2 py-2 text-left"
                onClick={() => setParam("status", status)}
                aria-label={`${label}: ${status === "lost" ? t.count : t.total_display}`}
              >
                <span className="block text-xs text-text-muted">{label}</span>
                <span className="block truncate font-mono text-sm font-semibold text-text-primary">
                  {status === "lost" ? t.count : compactTotal(t, summary.base_currency, !!masked)}
                </span>
              </button>
            ))}
          </div>
        )}
        {summary && (
          <div className="hidden gap-4 sm:grid sm:grid-cols-3">
            <KpiTile
              label="Open pipeline"
              value={<span className="font-mono">{masked ? summary.open.total_display : `≈ ${summary.open.total_display}`}</span>}
              hint={`${summary.open.count} open ${summary.open.count === 1 ? "deal" : "deals"}, approximate in ${summary.base_currency}`}
              onClick={() => setParam("status", "open")}
            />
            <KpiTile
              label="Won"
              value={<span className="font-mono">{masked ? summary.won.total_display : `≈ ${summary.won.total_display}`}</span>}
              hint={`${summary.won.count} won, at the rate on each close date`}
              onClick={() => setParam("status", "won")}
            />
            <KpiTile
              label="Lost"
              value={<span className="font-mono">{summary.lost.count}</span>}
              hint={summary.lost.count === 1 ? "deal lost" : "deals lost"}
              onClick={() => setParam("status", "lost")}
            />
          </div>
        )}
        {summary && summary.unconverted.length > 0 && !masked && (
          <p className="flex items-start gap-2 text-xs text-text-muted">
            <AlertTriangle size={14} className="mt-0.5 shrink-0" />
            Not in the totals for want of an exchange rate:{" "}
            {summary.unconverted.map((u) => `${u.count} in ${u.currency}`).join(", ")}.
          </p>
        )}
        {meta?.can.configure && summary?.rates_stale && (
          <p className="flex items-start gap-2 text-xs text-text-muted">
            <AlertTriangle size={14} className="mt-0.5 shrink-0" />
            Exchange rates for {summary.stale_currencies.join(", ")} are older than 30 days or missing.{" "}
            <Link to="/admin/deals/settings" className="text-signal-text underline">
              Update rates
            </Link>
          </p>
        )}

        <SectionCard>
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-end gap-3">
              <Field label="Search" htmlFor="dl-search" className="min-w-[14rem] flex-1">
                <div className="relative min-w-0">
                  <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
                  <Input id="dl-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Title, reference or company" className="pl-9" />
                </div>
              </Field>
              <div className="inline-flex rounded-md border border-line p-0.5" role="group" aria-label="View">
                <Button variant={view === "list" ? "soft" : "ghost"} size="sm" onClick={() => setParam("view", "")} aria-pressed={view === "list"}>
                  <List /> List
                </Button>
                <Button variant={view === "board" ? "soft" : "ghost"} size="sm" onClick={() => setParam("view", "board")} aria-pressed={view === "board"}>
                  <LayoutGrid /> Board
                </Button>
              </div>
            </div>
            <details className="group" open={filtered}>
              <summary className="cursor-pointer text-sm font-semibold text-signal-text">Filters{filtered ? " (on)" : ""}</summary>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {view === "list" && (
                  <Field label="Stage" htmlFor="dl-stage">
                    <Select value={params.get("stage_id") ?? ALL} onValueChange={(v) => setParam("stage_id", v)}>
                      <SelectTrigger id="dl-stage">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={ALL}>All stages</SelectItem>
                        {meta?.stages.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                )}
                {view === "list" && (
                  <Field label="Status" htmlFor="dl-status">
                    <Select value={params.get("status") ?? ALL} onValueChange={(v) => setParam("status", v)}>
                      <SelectTrigger id="dl-status">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={ALL}>Open, won and lost</SelectItem>
                        <SelectItem value="open">Open</SelectItem>
                        <SelectItem value="won">Won</SelectItem>
                        <SelectItem value="lost">Lost</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                )}
                <Field label="Owner" htmlFor="dl-owner">
                  <Select value={params.get("owner_id") === "me" ? "me" : ALL} onValueChange={(v) => setParam("owner_id", v)}>
                    <SelectTrigger id="dl-owner">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL}>Everyone I can see</SelectItem>
                      <SelectItem value="me">My deals</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Currency" htmlFor="dl-currency">
                  <Select value={params.get("currency") ?? ALL} onValueChange={(v) => setParam("currency", v)}>
                    <SelectTrigger id="dl-currency">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL}>All currencies</SelectItem>
                      {meta?.currencies.map((c) => (
                        <SelectItem key={c} value={c} className="font-mono">
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                {canValue && (
                  <>
                    <Field label={`Value from${params.get("currency") ? ` (${params.get("currency")})` : ` (≈ ${meta?.base_currency ?? "ZMW"})`}`} htmlFor="dl-min">
                      <Input id="dl-min" inputMode="decimal" className="font-mono" defaultValue={params.get("min_value") ?? ""} onBlur={(e) => setParam("min_value", e.target.value.replace(/[,\s]/g, ""))} />
                    </Field>
                    <Field label="Value up to" htmlFor="dl-max">
                      <Input id="dl-max" inputMode="decimal" className="font-mono" defaultValue={params.get("max_value") ?? ""} onBlur={(e) => setParam("max_value", e.target.value.replace(/[,\s]/g, ""))} />
                    </Field>
                  </>
                )}
                <Field label="Closing from" htmlFor="dl-from" hint="Expected close date, or close date for closed deals.">
                  <Input id="dl-from" type="date" value={params.get("close_from") ?? ""} onChange={(e) => setParam("close_from", e.target.value)} />
                </Field>
                <Field label="Closing up to" htmlFor="dl-to">
                  <Input id="dl-to" type="date" value={params.get("close_to") ?? ""} onChange={(e) => setParam("close_to", e.target.value)} />
                </Field>
                <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
                  <label className="flex items-center gap-2 text-sm text-text-primary">
                    <input type="checkbox" className="h-4 w-4" checked={params.get("overdue") === "1"} onChange={(e) => setParam("overdue", e.target.checked ? "1" : "")} />
                    Next step overdue
                  </label>
                  <label className="flex items-center gap-2 text-sm text-text-primary">
                    <input type="checkbox" className="h-4 w-4" checked={params.get("stuck") === "1"} onChange={(e) => setParam("stuck", e.target.checked ? "1" : "")} />
                    Stuck in stage
                  </label>
                  {filtered && (
                    <Button variant="ghost" size="sm" onClick={() => (setQ(""), setParams(view === "board" ? { view: "board" } : {}, { replace: true }))}>
                      Clear filters
                    </Button>
                  )}
                </div>
              </div>
            </details>
          </div>
        </SectionCard>

        {view === "board" && meta ? (
          <DealBoard meta={meta} filters={filters} canAddContract={canAddContract} />
        ) : (
          <SectionCard padded={false}>
            <SectionBody
              loading={data === null}
              error={error || undefined}
              onRetry={load}
              isEmpty={(data?.items.length ?? 0) === 0}
              empty={
                <EmptyState
                  icon={<Handshake size={24} />}
                  title={filtered ? "No deals match" : "No deals yet"}
                  description={filtered ? "Change the search or filters to see more." : "Add a deal from here, a company page or a lead in the inbox."}
                  action={!filtered && meta?.can.manage ? { label: "Add deal", onAction: () => setAdding(true) } : undefined}
                />
              }
            >
              <div className="flex items-center justify-end gap-2 px-4 pt-3">
                <label htmlFor="dl-sort" className="text-xs text-text-muted">
                  Sort
                </label>
                <Select value={params.get("sort") ?? "-updated"} onValueChange={(v) => setParam("sort", v === "-updated" ? "" : v)}>
                  <SelectTrigger id="dl-sort" className="h-8 w-48 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="-updated">Recently changed</SelectItem>
                    <SelectItem value="close">Closing soonest</SelectItem>
                    <SelectItem value="next_step">Next step soonest</SelectItem>
                    {canValue && <SelectItem value="-value">Highest value</SelectItem>}
                    <SelectItem value="stage">Stage</SelectItem>
                    <SelectItem value="-age">Oldest</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {/* phone: cards */}
              <div className="grid gap-3 p-4 md:hidden">
                {data?.items.map((d) => (
                  <DealCard key={d.id} deal={d} onMove={meta?.can.manage ? setMoving : undefined} />
                ))}
              </div>
              {/* wider screens: a table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Deal</TableHead>
                      <TableHead>Company</TableHead>
                      <TableHead>Stage</TableHead>
                      <TableHead className="text-right">Value</TableHead>
                      <TableHead>Close</TableHead>
                      <TableHead>Owner</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data?.items.map((d) => (
                      <TableRow key={d.id} className="cursor-pointer" onClick={() => navigate(`/admin/deals/${d.id}`)}>
                        <TableCell className="max-w-[18rem]">
                          <Link to={`/admin/deals/${d.id}`} className="block hover:underline" onClick={(e) => e.stopPropagation()}>
                            <span className="block font-mono text-xs text-text-muted">{d.reference}</span>
                            <span className="block truncate font-semibold">{d.title}</span>
                          </Link>
                        </TableCell>
                        <TableCell className="max-w-[14rem] truncate">{d.company.name}</TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {d.status === "open" ? <span className="text-sm">{d.stage.name}</span> : <DealStatusBadge status={d.status} />}
                            <DealFlags overdue={d.next_step_overdue} stuck={d.stuck} />
                          </div>
                          {d.status === "open" && <span className="text-xs text-text-muted">{daysLabel(d.days_in_stage)}</span>}
                        </TableCell>
                        <TableCell className="text-right font-mono">
                          {d.amount_display || <span className="font-sans text-text-muted">None</span>}
                          {d.base_amount_display && d.currency !== meta?.base_currency && (
                            <span className="block text-xs text-text-muted">≈ {d.base_amount_display}</span>
                          )}
                        </TableCell>
                        <TableCell className={cn("whitespace-nowrap", !d.close_date && !d.expected_close_date && "text-text-muted")}>
                          {fmtDay(d.status === "open" ? d.expected_close_date : d.close_date) || "Not set"}
                        </TableCell>
                        <TableCell className="max-w-[10rem] truncate">{d.owner.name}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {data && data.total > PAGE_SIZE && (
                <DataTablePagination page={page} pageSize={PAGE_SIZE} total={data.total} onPageChange={(p) => setParam("page", String(p))} />
              )}
            </SectionBody>
          </SectionCard>
        )}
      </div>
      <CreateDealDialog open={adding} onOpenChange={setAdding} source="MANUAL" onCreated={(d) => navigate(`/admin/deals/${d.id}`)} />
      {moving && (
        <MoveDialog
          open
          onOpenChange={(o) => !o && setMoving(null)}
          deal={moving}
          meta={meta}
          onMoved={(d) => d.status === "won" && setWon(d)}
          onStale={() => void load()}
        />
      )}
      <WonContractPrompt deal={won} onClose={() => setWon(null)} canAdd={canAddContract} />
    </PageTransition>
  );
}

/** A short total for the phone summary row, for example "≈ ZMW 10.1M". */
function compactTotal(t: { total: number | null; total_display: string }, currency: string, masked: boolean): string {
  if (masked || t.total == null) return t.total_display;
  const n = new Intl.NumberFormat("en-ZM", { notation: "compact", maximumFractionDigits: 1 }).format(t.total);
  return `≈ ${currency} ${n}`;
}
