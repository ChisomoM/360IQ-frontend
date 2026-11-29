import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Activity } from "@/components/icons";
import { EmptyState } from "@/components/shared/EmptyState";
import { SectionBody } from "@/components/shared/SectionBody";
import { SectionCard } from "@/components/shared/SectionCard";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { getSignals } from "@/lib/api/captures";
import { formatDate } from "@/lib/format";
import { fmtValue } from "@/lib/contracts";
import type { SignalView } from "@/types/capture";

const LABEL: Record<string, string> = {
  PERSON_DETAIL: "Person detail",
  COMPANY_DETAIL: "Company detail",
  NEED: "Need",
  BUDGET: "Budget",
  TIMELINE: "Timeline",
  CONNECTION: "Connection",
  NEXT_STEP: "Next step",
  NOTE: "Note",
};

/** Contract signals: the term, how its value is shown, and its ValueIQ category. */
const CONTRACT_TERM: Record<string, { label: string; kind: string }> = {
  contract_value: { label: "Contract value", kind: "AMOUNT" },
  payment_terms: { label: "Payment terms", kind: "TEXT" },
  term_length: { label: "Term length", kind: "DURATION" },
  renewal_type: { label: "Renewal", kind: "RENEWAL" },
  termination_rights: { label: "Termination rights", kind: "TEXT" },
  penalties: { label: "Penalties", kind: "TEXT" },
  liability_limit: { label: "Liability limit", kind: "TEXT" },
  service_levels: { label: "Service levels", kind: "TEXT" },
  exclusivity: { label: "Exclusivity", kind: "TEXT" },
  governing_law: { label: "Governing law", kind: "TEXT" },
};
const CATEGORY: Record<string, string> = { FINANCIAL: "Financial", LONGEVITY: "Longevity", STRATEGIC: "Strategic", RISK: "Risk" };

/**
 * Confirmed lead signals from CaptureIQ for a person or company, with where the lead
 * came from. The server masks sensitive values for people without profiles.view_sensitive.
 */
export function SignalsPanel({ entity, id }: { entity: "person" | "company"; id: string }) {
  const [items, setItems] = useState<SignalView[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    getSignals(entity === "person" ? { contact_id: id } : { account_id: id })
      .then((r) => alive && setItems(r))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [entity, id]);

  const sources = Array.from(new Set((items ?? []).filter((s) => !s.contract_id).map((s) => s.lead_source).filter(Boolean)));

  return (
    <SectionCard title="Signals" padded={false}>
      <SectionBody
        loading={!failed && items === null}
        error={failed ? "Signals could not be loaded." : undefined}
        isEmpty={items?.length === 0}
        empty={<EmptyState icon={<Activity size={24} />} title="No captured signals yet" description="Needs, budgets and next steps confirmed from captured leads or approved research, and terms confirmed in contracts, appear here." />}
      >
        {sources.length > 0 && (
          <p className="px-6 pb-3 text-sm text-text-secondary">
            Lead source: <span className="font-semibold text-text-primary">{sources.join(", ")}</span>
          </p>
        )}
        <ul className="divide-y divide-line border-t border-line">
          {(items ?? []).map((s) => {
            const term = s.contract_id ? CONTRACT_TERM[s.field] : undefined;
            return (
              <li key={s.id} className="flex min-w-0 flex-col items-start gap-1.5 px-6 py-3 text-sm sm:flex-row sm:gap-3">
                <StatusBadge tone="neutral" className="sm:w-32 sm:shrink-0 sm:justify-center">
                  {s.contract_id ? (CATEGORY[s.category ?? ""] ?? "Contract") : (LABEL[s.signal_type] ?? s.signal_type)}
                </StatusBadge>
                <div className="min-w-0 flex-1">
                  {term ? (
                    <p className="break-words text-text-primary">
                      <span className="font-semibold">{term.label}:</span>{" "}
                      <span className={term.kind === "AMOUNT" || term.kind === "DURATION" ? "font-mono" : undefined}>{fmtValue(term.kind, s.value)}</span>
                    </p>
                  ) : (
                    <p className="break-words text-text-primary">{s.value}</p>
                  )}
                  <p className="mt-0.5 text-xs text-text-muted">
                    {s.contract_id ? (
                      <>
                        {s.origin && <span className="font-mono">{s.origin} · </span>}
                        <Link to={`/admin/contracts/${s.contract_id}`} className="text-signal-text hover:underline">
                          {s.lead_source || "Contract"}
                        </Link>{" "}
                        · {formatDate(s.captured_at)}
                      </>
                    ) : (
                      <>
                        {s.origin}
                        {s.lead_source ? ` · ${s.lead_source}` : ""} · {formatDate(s.captured_at)}
                      </>
                    )}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </SectionBody>
    </SectionCard>
  );
}
