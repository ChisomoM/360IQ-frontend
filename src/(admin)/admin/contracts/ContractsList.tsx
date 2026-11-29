import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Plus, ScrollText, Search } from "@/components/icons";
import { PageTransition } from "@/components/PageTransition";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionBody } from "@/components/shared/SectionBody";
import { SectionCard } from "@/components/shared/SectionCard";
import { Field } from "@/components/profiles/formParts";
import { AddContractDialog } from "@/components/contracts/AddContractDialog";
import { ContractAlertsPanel } from "@/components/contracts/ContractAlerts";
import { ContractTable } from "@/components/contracts/ContractTable";
import { CONTRACTS_CHANGED, getContractMeta, listContracts } from "@/lib/api/contracts";
import { STATUS_ORDER } from "@/lib/contracts";
import { useAuth } from "@/lib/context/useAuth";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import type { Contract, ContractMeta } from "@/types/contract";

const ALL = "ALL";

/** ContractIQ: every contract you may open, soonest key date first. */
export function ContractsList() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [contracts, setContracts] = useState<Contract[] | null>(null);
  const [meta, setMeta] = useState<ContractMeta | null>(null);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const { user } = useAuth();
  // adding uploads through /documents, which needs documents.create as well
  const canAdd = Boolean(meta?.can_manage) && hasPermission(user, PERMISSIONS["documents.create"]);
  const company = params.get("company") ?? ALL;
  const status = params.get("status") ?? ALL;
  const [q, setQ] = useState(params.get("q") ?? "");

  const setParam = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (!v || v === ALL) next.delete(k);
    else next.set(k, v);
    setParams(next, { replace: true });
  };

  const load = useCallback(async () => {
    try {
      setContracts(await listContracts());
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load contracts.");
      setContracts((prev) => prev ?? []);
    }
  }, []);
  useEffect(() => {
    void load();
    getContractMeta()
      .then(setMeta)
      .catch(() => setMeta(null));
    window.addEventListener(CONTRACTS_CHANGED, load);
    return () => window.removeEventListener(CONTRACTS_CHANGED, load);
  }, [load]);

  // refresh while any file is still being read
  const anyReading = contracts?.some((c) => c.status === "READING");
  useEffect(() => {
    if (!anyReading) return;
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [anyReading, load]);

  const companies = useMemo(() => {
    const m = new Map<string, string>();
    (contracts ?? []).forEach((c) => m.set(c.company.id, c.company.name));
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [contracts]);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (contracts ?? []).filter(
      (c) =>
        (company === ALL || c.company.id === company) &&
        (status === ALL || c.status === status) &&
        (!term || c.title.toLowerCase().includes(term) || c.company.name.toLowerCase().includes(term) || c.deal_id.toLowerCase().includes(term)),
    );
  }, [contracts, company, status, q]);

  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    (contracts ?? []).forEach((c) => (m[c.status] = (m[c.status] ?? 0) + 1));
    return m;
  }, [contracts]);

  const filtered = company !== ALL || status !== ALL || q.trim() !== "";

  return (
    <PageTransition>
      <div className="flex w-full min-w-0 flex-col gap-5">
        <PageHeader
          title="ContractIQ"
          description="Contracts in order of their next key date. The notice deadline comes before the end date, so no renewal window is missed."
          actions={
            canAdd && (
              <Button onClick={() => setAdding(true)}>
                <Plus /> Add contract
              </Button>
            )
          }
        />

        <ContractAlertsPanel />

        <SectionCard>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_16rem_14rem]">
            <Field label="Search" htmlFor="ct-search" className="sm:col-span-2 lg:col-span-1">
              <div className="relative min-w-0">
                <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
                <Input
                  id="ct-search"
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setParam("q", e.target.value);
                  }}
                  placeholder="Title, company or deal ID"
                  className="pl-9"
                />
              </div>
            </Field>
            <Field label="Company" htmlFor="ct-company">
              <Select value={company} onValueChange={(v) => setParam("company", v)}>
                <SelectTrigger id="ct-company">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>All companies</SelectItem>
                  {companies.map(([id, name]) => (
                    <SelectItem key={id} value={id}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Status" htmlFor="ct-status">
              <Select value={status} onValueChange={(v) => setParam("status", v)}>
                <SelectTrigger id="ct-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>All statuses</SelectItem>
                  {STATUS_ORDER.map((s) => (
                    <SelectItem key={s} value={s}>
                      {meta?.statuses?.[s] ?? s}
                      {counts[s] ? ` (${counts[s]})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
        </SectionCard>

        <SectionCard padded={false}>
          <SectionBody
            loading={contracts === null}
            error={error || undefined}
            onRetry={load}
            isEmpty={shown.length === 0}
            empty={
              <EmptyState
                icon={<ScrollText size={24} />}
                title={filtered ? "No contracts match" : "No contracts yet"}
                description={
                  filtered
                    ? "Change the search or filters to see more."
                    : "Add a contract to see its key terms, notice deadline and end date, with a reminder before each."
                }
                action={!filtered && canAdd ? { label: "Add contract", onAction: () => setAdding(true) } : undefined}
              />
            }
          >
            <ContractTable contracts={shown} />
          </SectionBody>
        </SectionCard>
      </div>
      <AddContractDialog open={adding} onOpenChange={setAdding} onDone={(id) => navigate(`/admin/contracts/${id}`)} />
    </PageTransition>
  );
}
