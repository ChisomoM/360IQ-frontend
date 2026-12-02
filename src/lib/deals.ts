import type { Deal, DealFields, DealMeta, MissingField, StageConfig } from "@/types/deal";

/** Today as YYYY-MM-DD in the browser's time zone. */
export function todayISO(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** "3 days", "1 day", "today". */
export function daysLabel(n: number): string {
  if (n <= 0) return "today";
  return n === 1 ? "1 day" : `${n} days`;
}

/**
 * Parses a typed amount: "1,200,000", "40000.5". Returns null for empty input and
 * NaN for text that is not a number with at most two decimals.
 */
export function parseAmount(text: string): number | null {
  const t = text.replace(/[,\s]/g, "");
  if (!t) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return Number.NaN;
  return Number(t);
}

/** Shows a number with thousands separators for an input: 1200000 -> "1,200,000". */
export function amountInput(v: number | null | undefined): string {
  if (v === null || v === undefined) return "";
  const [whole, frac] = String(v).split(".");
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (frac ? `.${frac}` : "");
}

/** Open stages first in their order, then Won, then Lost (as the server sends them). */
export function orderedStages(meta: DealMeta | null): StageConfig[] {
  return meta?.stages ?? [];
}

/** The stage after the deal's current one, or null for closed deals. */
export function nextStageOf(meta: DealMeta | null, deal: Pick<Deal, "stage">): StageConfig | null {
  const stages = orderedStages(meta);
  const i = stages.findIndex((s) => s.id === deal.stage.id);
  if (deal.stage.kind !== "OPEN" || i < 0 || i + 1 >= stages.length) return null;
  return stages[i + 1];
}

/**
 * What a deal misses for a stage, worked out on the screen from the stage's gate
 * (the server checks again on the move). Used where only the list row is loaded.
 */
export function missingFor(deal: Deal, stage: StageConfig, meta: DealMeta | null, hasMain = Boolean(deal.main_contact)): MissingField[] {
  const label = (code: string) => meta?.gate_fields.find((g) => g.code === code)?.label ?? code;
  const out: MissingField[] = [];
  for (const f of stage.required_fields) {
    let ok = true;
    switch (f) {
      case "main_contact":
        ok = hasMain;
        break;
      case "value":
        ok = deal.value_masked ? true : (deal.amount ?? 0) > 0;
        break;
      case "next_step":
        ok = Boolean(deal.next_step.trim() && deal.next_step_date);
        break;
      case "expected_close_date":
        ok = Boolean(deal.expected_close_date);
        break;
      case "close_date":
        // the move dialog fills today; a deal moving back to open loses it
        ok = stage.kind !== "OPEN" && Boolean(deal.close_date) && deal.stage.kind !== "OPEN";
        break;
      case "loss_reason":
        ok = false; // a deal that is not lost has none
        break;
      case "competitors":
        ok = deal.competitors.length > 0;
        break;
    }
    if (!ok) out.push({ field: f, label: label(f) });
  }
  return out;
}

/** Only the fields that were filled, for a move or an edit. */
export function filledFields(f: DealFields): DealFields {
  const out: DealFields = {};
  (Object.keys(f) as (keyof DealFields)[]).forEach((k) => {
    const v = f[k];
    if (v === undefined) return;
    if (typeof v === "string" && v.trim() === "" && k !== "loss_note") return;
    (out as Record<string, unknown>)[k] = v;
  });
  return out;
}
