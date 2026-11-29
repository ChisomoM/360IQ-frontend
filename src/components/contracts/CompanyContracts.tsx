import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus, ScrollText } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/EmptyState";
import { SectionBody } from "@/components/shared/SectionBody";
import { SectionCard } from "@/components/shared/SectionCard";
import { CONTRACTS_CHANGED, getContractMeta, listContracts } from "@/lib/api/contracts";
import { useAuth } from "@/lib/context/useAuth";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import type { Contract } from "@/types/contract";
import { AddContractDialog } from "./AddContractDialog";
import { ContractTable } from "./ContractTable";

/** The Contracts section of a company profile: the company's contracts from ContractIQ. */
export function CompanyContracts({ companyId, companyName, canView }: { companyId: string; companyName: string; canView: boolean }) {
  const navigate = useNavigate();
  const [contracts, setContracts] = useState<Contract[] | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const { user } = useAuth();

  const load = useCallback(async () => {
    if (!canView) return;
    try {
      setContracts(await listContracts({ company_id: companyId }));
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load contracts.");
      setContracts([]);
    }
  }, [companyId, canView]);

  useEffect(() => {
    void load();
    if (canView) {
      getContractMeta()
        .then((m) => setCanManage(m.can_manage && hasPermission(user, PERMISSIONS["documents.create"])))
        .catch(() => setCanManage(false));
    }
    window.addEventListener(CONTRACTS_CHANGED, load);
    return () => window.removeEventListener(CONTRACTS_CHANGED, load);
  }, [load, canView, user]);

  if (!canView) {
    return (
      <SectionCard>
        <EmptyState icon={<ScrollText size={24} />} title="Contracts are not available to you" description="Ask an administrator for access to ContractIQ to see this company's contracts." />
      </SectionCard>
    );
  }

  return (
    <SectionCard
      padded={false}
      title="Contracts"
      actions={
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="ghost">
            <Link to={`/admin/contracts?company=${companyId}`}>Open in ContractIQ</Link>
          </Button>
          {canManage && (
            <Button size="sm" onClick={() => setAdding(true)}>
              <Plus /> Add contract
            </Button>
          )}
        </div>
      }
    >
      <SectionBody
        loading={contracts === null}
        error={error || undefined}
        onRetry={load}
        isEmpty={(contracts ?? []).length === 0}
        empty={
          <EmptyState
            icon={<ScrollText size={24} />}
            title="No contracts with this company"
            description="Add one to track its notice deadline and end date, with reminders before each."
            action={canManage ? { label: "Add contract", onAction: () => setAdding(true) } : undefined}
          />
        }
      >
        <ContractTable contracts={contracts ?? []} showCompany={false} />
      </SectionBody>
      <AddContractDialog open={adding} onOpenChange={setAdding} company={{ id: companyId, name: companyName }} onDone={(id) => navigate(`/admin/contracts/${id}`)} />
    </SectionCard>
  );
}
