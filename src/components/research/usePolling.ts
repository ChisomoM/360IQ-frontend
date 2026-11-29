import { useEffect } from "react";

export const POLL_MS = 5000;

/**
 * Calls `load` every five seconds while `active`. The next call is only planned after the
 * last one has answered, and nothing more is planned once the component is gone.
 */
export function usePolling(active: boolean, load: () => Promise<void>) {
  useEffect(() => {
    if (!active) return;
    let stopped = false;
    let timer: number | undefined;
    const plan = () => {
      timer = window.setTimeout(() => {
        void load().finally(() => {
          if (!stopped) plan();
        });
      }, POLL_MS);
    };
    plan();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [active, load]);
}
