import { useEffect, useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { listDeals } from "@/lib/api/deals";
import type { Deal } from "@/types/deal";

const NONE = "__none";

export interface PickedDeal {
  id: string;
  reference: string;
  title: string;
}

/**
 * Picks one of a company's deals, for linking a contract. It replaces the typed
 * deal ID: only deals the user may see are offered, open and won ones first.
 */
export function DealPicker({
  companyId,
  value,
  onChange,
  id,
  disabled,
}: {
  companyId: string | null;
  value: PickedDeal | null;
  onChange: (d: PickedDeal | null) => void;
  id?: string;
  disabled?: boolean;
}) {
  const [deals, setDeals] = useState<Deal[] | null>(null);
  useEffect(() => {
    let alive = true;
    if (!companyId) {
      setDeals([]);
      return;
    }
    setDeals(null);
    listDeals({ company_id: companyId, page_size: "100", sort: "stage" })
      .then((p) => alive && setDeals(p.items.filter((d) => d.status !== "lost" || d.id === value?.id)))
      .catch(() => alive && setDeals([]));
    return () => {
      alive = false;
    };
  }, [companyId]); // eslint-disable-line react-hooks/exhaustive-deps

  const options = [...(deals ?? [])];
  if (value && !options.some((d) => d.id === value.id)) options.unshift({ id: value.id, reference: value.reference, title: value.title } as Deal);
  return (
    <Select
      value={value?.id ?? NONE}
      disabled={disabled || !companyId || deals === null}
      onValueChange={(v) => {
        if (v === NONE) return onChange(null);
        const d = options.find((x) => x.id === v);
        if (d) onChange({ id: d.id, reference: d.reference, title: d.title });
      }}
    >
      <SelectTrigger id={id}>
        <SelectValue placeholder={!companyId ? "Choose the company first" : deals === null ? "Loading deals" : "No deal"} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NONE}>No deal</SelectItem>
        {options.map((d) => (
          <SelectItem key={d.id} value={d.id}>
            <span className="font-mono">{d.reference}</span> {d.title}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
