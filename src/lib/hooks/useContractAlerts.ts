import { useCallback, useEffect, useState } from "react";
import { CONTRACTS_CHANGED, listContractAlerts } from "@/lib/api/contracts";

/** The unread reminder count for the nav badge. Quiet on errors: it is a convenience. */
export function useContractAlertCount(enabled: boolean): number {
  const [count, setCount] = useState(0);
  const load = useCallback(async () => {
    try {
      setCount((await listContractAlerts(1)).unread);
    } catch {
      /* the badge is a convenience */
    }
  }, []);
  useEffect(() => {
    if (!enabled) return;
    void load();
    const t = setInterval(load, 5 * 60_000);
    window.addEventListener(CONTRACTS_CHANGED, load);
    return () => {
      clearInterval(t);
      window.removeEventListener(CONTRACTS_CHANGED, load);
    };
  }, [enabled, load]);
  return enabled ? count : 0;
}
