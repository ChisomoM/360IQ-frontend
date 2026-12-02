import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Handshake, Plus } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/EmptyState";
import { SectionBody } from "@/components/shared/SectionBody";
import { SectionCard } from "@/components/shared/SectionCard";
import { DEALS_CHANGED, getDealSummary, listDeals } from "@/lib/api/deals";
import type { Deal, DealSummary } from "@/types/deal";
import { CreateDealDialog } from "./CreateDealDialog";
import { DealCard } from "./DealCard";
import { useDealMeta } from "./useDealMeta";

/** The Deals tab of a company: its deals, open ones first, and "Add deal". */
export function CompanyDeals({ company }: { company: { id: string; name: string } }) {
  const navigate = useNavigate();
  const { meta } = useDealMeta();
  const [deals, setDeals] = useState<Deal[] | null>(null);
  const [summary, setSummary] = useState<DealSummary | null>(null);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    try {
      const [p, s] = await Promise.all([listDeals({ company_id: company.id, sort: "stage", page_size: "100" }), getDealSummary({ company_id: company.id })]);
      setDeals(p.items);
      setSummary(s);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the deals.");
      setDeals((d) => d ?? []);
    }
  }, [company.id]);
  useEffect(() => {
    void load();
    window.addEventListener(DEALS_CHANGED, load);
    return () => window.removeEventListener(DEALS_CHANGED, load);
  }, [load]);

  const canAdd = Boolean(meta?.can.manage);
  return (
    <SectionCard
      title="Deals"
      actions={
        canAdd && (
          <Button size="sm" onClick={() => setAdding(true)}>
            <Plus /> Add deal
          </Button>
        )
      }
    >
      {summary && summary.open.count + summary.won.count > 0 && !summary.value_masked && (
        <p className="mb-3 text-sm text-text-secondary">
          Open: <span className="font-mono">≈ {summary.open.total_display}</span> in {summary.open.count} · Won:{" "}
          <span className="font-mono">≈ {summary.won.total_display}</span> in {summary.won.count}
        </p>
      )}
      <SectionBody
        loading={deals === null}
        error={error || undefined}
        onRetry={load}
        isEmpty={(deals?.length ?? 0) === 0}
        empty={
          <EmptyState
            icon={<Handshake size={24} />}
            title="No deals with this company"
            description="A deal is one opportunity with this company: its stage, value, the people involved and how it moved."
            action={canAdd ? { label: "Add deal", onAction: () => setAdding(true) } : undefined}
          />
        }
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {deals?.map((d) => (
            <DealCard key={d.id} deal={d} />
          ))}
        </div>
      </SectionBody>
      <CreateDealDialog open={adding} onOpenChange={setAdding} source="COMPANY" company={company} onCreated={(d) => navigate(`/admin/deals/${d.id}`)} />
    </SectionCard>
  );
}
