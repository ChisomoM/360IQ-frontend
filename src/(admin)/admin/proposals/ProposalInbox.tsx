import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Inbox as InboxIcon, RefreshCw } from "@/components/icons";
import { PageTransition } from "@/components/PageTransition";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionBody } from "@/components/shared/SectionBody";
import { SectionCard } from "@/components/shared/SectionCard";
import { TableSkeleton } from "@/components/shared/TableSkeleton";
import { Pager, TabBar } from "@/components/profiles/ui";
import { ProposalCard } from "@/components/proposals/ProposalCard";
import { ForbiddenState } from "@/components/proposals/parts";
import { errorStatus, errorText, listProposals } from "@/lib/api/proposals";
import type { Proposal, ProposalStatus } from "@/types/proposal";

type Filter = Exclude<ProposalStatus, "DENIED"> | "ALL";
const PAGE_SIZE = 25;

// denied suggestions are deleted, so there is no tab for them
const TABS: { id: Filter; label: string }[] = [
  { id: "PROPOSED", label: "To review" },
  { id: "APPROVED", label: "Approved" },
  { id: "SUPERSEDED", label: "Replaced" },
  { id: "ALL", label: "All" },
];

const EMPTY: Record<Filter, { title: string; description: string }> = {
  PROPOSED: {
    title: "Nothing waiting for review",
    description: "AI suggestions appear here when there is something for you to check. You only see the kinds you are allowed to review.",
  },
  APPROVED: { title: "Nothing approved yet", description: "Suggestions you or your colleagues approve are listed here." },
  SUPERSEDED: { title: "Nothing replaced", description: "A waiting copy is listed here when the same suggestion has already been approved." },
  ALL: { title: "No suggestions yet", description: "AI suggestions appear here when there is something for you to check." },
};

/** The review inbox: nothing an AI suggests takes effect until a person approves it here. */
export function ProposalInbox() {
  const [params, setParams] = useSearchParams();
  const filter: Filter = TABS.find((t) => t.id === params.get("status"))?.id ?? "PROPOSED";
  const page = Math.max(1, Math.floor(Number(params.get("page"))) || 1);

  const [items, setItems] = useState<Proposal[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  // only the newest request may change the page
  const latest = useRef(0);

  const show = useCallback(
    (f: Filter, p: number, replace = false) => {
      const next: Record<string, string> = {};
      if (f !== "PROPOSED") next.status = f;
      if (p > 1) next.page = String(p);
      setParams(next, { replace });
    },
    [setParams]
  );

  const load = useCallback(async () => {
    const mine = ++latest.current;
    setLoading(true);
    setError(null);
    try {
      const r = await listProposals({ status: filter === "ALL" ? undefined : filter, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE });
      if (mine !== latest.current) return;
      // the page emptied because suggestions were decided: go back to an earlier one
      if (r.items.length === 0 && page > 1) {
        show(filter, Math.max(1, Math.min(page - 1, Math.ceil(r.total / PAGE_SIZE))), true);
        return;
      }
      setForbidden(false);
      setItems(r.items);
      setTotal(r.total);
      setLoading(false);
    } catch (e) {
      if (mine !== latest.current) return;
      if (errorStatus(e) === 403) setForbidden(true);
      else setError(errorText(e, "Could not load the suggestions."));
      setLoading(false);
    }
  }, [filter, page, show]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <PageTransition>
      <div className="mx-auto flex w-full min-w-0 max-w-3xl flex-col gap-5">
        <PageHeader
          title="AI suggestions"
          description="Check the evidence, then approve, edit or deny. Nothing takes effect until someone approves it."
          actions={
            !forbidden && (
              <Button type="button" variant="secondary" onClick={() => void load()} disabled={loading}>
                <RefreshCw /> Refresh
              </Button>
            )
          }
        />

        {forbidden ? (
          <SectionCard padded={false}>
            <ForbiddenState />
          </SectionCard>
        ) : (
          <TabBar<Filter> tabs={TABS} active={filter} onChange={(f) => show(f, 1)}>
            <SectionCard padded={false}>
              <SectionBody
                loading={loading}
                skeleton={<TableSkeleton rows={5} columns={2} />}
                error={error ?? undefined}
                onRetry={() => void load()}
                isEmpty={items.length === 0}
                empty={<EmptyState icon={<InboxIcon size={24} />} title={EMPTY[filter].title} description={EMPTY[filter].description} />}
              >
                <ul className="divide-y divide-line">
                  {items.map((p) => (
                    <ProposalCard key={p.id} proposal={p} />
                  ))}
                </ul>
              </SectionBody>
              {!loading && !error && <Pager page={page} pageSize={PAGE_SIZE} total={total} onPage={(p) => show(filter, p)} />}
            </SectionCard>
          </TabBar>
        )}
      </div>
    </PageTransition>
  );
}
