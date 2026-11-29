import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Bell, Check, Clock } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { SectionCard } from "@/components/shared/SectionCard";
import { listContractAlerts, markContractAlertRead, notifyContractsChanged } from "@/lib/api/contracts";
import { fmtDay, relDays } from "@/lib/contracts";
import type { ContractAlert } from "@/types/contract";

/** Renewal reminders for the signed-in person: notice deadlines and expiries. */
export function ContractAlertsPanel() {
  const [alerts, setAlerts] = useState<ContractAlert[]>([]);
  const [showRead, setShowRead] = useState(false);
  const load = useCallback(async () => {
    try {
      setAlerts((await listContractAlerts(50)).alerts);
    } catch {
      setAlerts([]);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const shown = alerts.filter((a) => showRead || !a.read);
  if (alerts.length === 0) return null;

  const read = async (a: ContractAlert) => {
    try {
      await markContractAlertRead(a.id);
      setAlerts((x) => x.map((y) => (y.id === a.id ? { ...y, read: true } : y)));
      notifyContractsChanged();
    } catch {
      /* stays unread; the next load shows the truth */
    }
  };

  return (
    <SectionCard
      title={
        <span className="inline-flex items-center gap-2">
          <Bell size={18} aria-hidden="true" /> Reminders
        </span>
      }
      actions={
        <Button size="sm" variant="ghost" onClick={() => setShowRead((x) => !x)} aria-pressed={showRead}>
          {showRead ? "Hide read" : "Show read"}
        </Button>
      }
    >
      {shown.length === 0 ? (
        <p className="text-sm text-text-secondary">No new reminders.</p>
      ) : (
        <ul className="divide-y divide-line">
          {shown.map((a) => (
            <li key={a.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-start gap-3">
                <span className={a.kind === "NOTICE" ? "mt-0.5 text-risk" : "mt-0.5 text-caution"} aria-hidden="true">
                  {a.kind === "NOTICE" ? <AlertTriangle size={18} /> : <Clock size={18} />}
                </span>
                <div className="min-w-0">
                  <p className="text-sm text-text-primary">
                    <Link to={`/admin/contracts/${a.contract_id}`} className="font-semibold text-signal-text hover:underline">
                      {a.contract_title}
                    </Link>{" "}
                    with {a.company_name}:{" "}
                    {a.kind === "NOTICE" ? "notice deadline" : "ends"} <span className="font-mono font-semibold">{fmtDay(a.due_date)}</span> ({relDays(a.due_date)})
                  </p>
                  {a.unconfirmed && <p className="text-xs text-caution">This date rests on terms nobody has confirmed yet.</p>}
                </div>
              </div>
              {!a.read && (
                <Button size="sm" variant="ghost" className="self-start sm:self-auto" onClick={() => read(a)}>
                  <Check /> Mark read
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}
