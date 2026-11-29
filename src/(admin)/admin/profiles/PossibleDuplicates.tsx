import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, Loader2 } from "@/components/icons";
import { PageTransition } from "@/components/PageTransition";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionCard } from "@/components/shared/SectionCard";
import { listPossibleDuplicates, resolvePossibleDuplicate, type PossibleDuplicate } from "@/lib/api/profiles";

const REASON: Record<string, string> = {
  EMAIL: "the same email address",
  PHONE: "the same phone number",
  PHONE_DIFFERENT_NAME: "the same phone number",
  DOMAIN: "the same website domain",
};

/**
 * Records created by people who cannot see contact details, which turned out to share an email,
 * phone or domain with an existing record. Only people who can see those details are shown this list.
 */
export function PossibleDuplicates() {
  const [items, setItems] = useState<PossibleDuplicate[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(await listPossibleDuplicates());
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load possible duplicates");
      setItems([]);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const act = async (d: PossibleDuplicate, action: "merge" | "dismiss", survivor?: string) => {
    setBusy(d.id);
    try {
      await resolvePossibleDuplicate(d.id, action, survivor);
      toast.success(action === "merge" ? "Merged. You can undo this from the record's merge history." : "Dismissed");
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not resolve this");
    } finally {
      setBusy(null);
    }
  };

  return (
    <PageTransition>
      <div className="flex w-full min-w-0 flex-col gap-5">
        <PageHeader
          crumb={
            <Link to="/admin/people" className="inline-flex items-center gap-1 font-medium text-signal-text hover:underline">
              <ArrowLeft size={14} /> People
            </Link>
          }
          title="Possible duplicates" description="These records share a contact detail with an existing one. Decide whether they are the same." />
        {items === null && <Loader2 className="h-5 w-5 animate-spin" />}
        {items && items.length === 0 && <SectionCard title="Nothing to review">No possible duplicates are waiting.</SectionCard>}
        {items?.map((d) => {
          const base = d.entity_type === "PERSON" ? "/admin/people" : "/admin/companies";
          return (
            <SectionCard key={d.id} title={`${d.record_name} and ${d.other_name}`}>
              <p className="text-sm text-text-secondary">They have {REASON[d.reason] ?? "a contact detail"} in common.</p>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                <Link className="text-signal-text underline" to={`${base}/${d.record_id}`}>
                  Open {d.record_name}
                </Link>
                <Link className="text-signal-text underline" to={`${base}/${d.other_id}`}>
                  Open {d.other_name}
                </Link>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button type="button" size="sm" disabled={busy === d.id} onClick={() => void act(d, "merge", d.other_id)}>
                  Merge into {d.other_name}
                </Button>
                <Button type="button" size="sm" variant="outline" disabled={busy === d.id} onClick={() => void act(d, "merge", d.record_id)}>
                  Merge into {d.record_name}
                </Button>
                <Button type="button" size="sm" variant="outline" disabled={busy === d.id} onClick={() => void act(d, "dismiss")}>
                  They are different
                </Button>
              </div>
            </SectionCard>
          );
        })}
      </div>
    </PageTransition>
  );
}
