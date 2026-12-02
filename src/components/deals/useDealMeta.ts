import { useCallback, useEffect, useState } from "react";
import { getDealMeta } from "@/lib/api/deals";
import type { DealMeta } from "@/types/deal";

let cached: Promise<DealMeta> | null = null;

/** Stages, gates, loss reasons, currencies and the caller's capabilities, loaded once and shared. */
export function useDealMeta(): { meta: DealMeta | null; error: string; reload: () => void } {
  const [meta, setMeta] = useState<DealMeta | null>(null);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    if (!cached) cached = getDealMeta();
    cached
      .then((m) => alive && (setMeta(m), setError("")))
      .catch((e) => {
        cached = null;
        if (alive) setError(e instanceof Error ? e.message : "Could not load the deal settings.");
      });
    return () => {
      alive = false;
    };
  }, [tick]);
  const reload = useCallback(() => {
    cached = null;
    setTick((t) => t + 1);
  }, []);
  return { meta, error, reload };
}

/** Forget the cached meta after the settings change. */
export function resetDealMeta() {
  cached = null;
}
