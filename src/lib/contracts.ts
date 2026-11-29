import { money } from "@/lib/format";
import type { Tone } from "@/lib/status";
import type { ContractStatus } from "@/types/contract";

/** A date-only value (YYYY-MM-DD) as a local date, so time zones never move it a day. */
export function dayDate(value: string | null | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? "");
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** `31 Dec 2026` for a date-only value (or the date part of a timestamp, in local time); '' when missing. */
export function fmtDay(value: string | null | undefined): string {
  let d = dayDate(value);
  if (!d && value) {
    const t = new Date(value);
    if (!Number.isNaN(t.getTime())) d = t;
  }
  // fixed month names: browsers write September as "Sept"
  return d ? `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : "";
}

/** Whole days from today to the date (negative when past). */
export function daysUntil(value: string | null | undefined, today = new Date()): number | null {
  const d = dayDate(value);
  if (!d) return null;
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((d.getTime() - t.getTime()) / 86_400_000);
}

/** "in 12 days", "today", "3 days ago". */
export function relDays(value: string | null | undefined): string {
  const n = daysUntil(value);
  if (n === null) return "";
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  if (n === -1) return "yesterday";
  return n > 0 ? `in ${n} days` : `${-n} days ago`;
}

/** "ZMW 1250000.00" as `ZMW 1,250,000`, keeping cents when there are any. Other currencies keep their code. */
export function fmtAmount(value: string | null | undefined): string {
  const m = /^([A-Z]{3})\s+(\d+(?:\.\d+)?)$/.exec((value ?? "").trim());
  if (!m) return value ?? "";
  const n = Number(m[2]);
  const whole = Number.isInteger(n);
  try {
    const s = money(n, m[1]);
    if (whole) return s;
    return new Intl.NumberFormat("en-ZM", { style: "currency", currency: m[1], currencyDisplay: "code", minimumFractionDigits: 2 }).format(n);
  } catch {
    return `${m[1]} ${m[2]}`;
  }
}

export const RENEWAL_LABEL: Record<string, string> = {
  AUTO: "Renews automatically",
  MANUAL: "Renewal must be agreed",
  NONE: "Does not renew",
};

/** A value as it should be read on screen, by kind. */
export function fmtValue(kind: string, value: string): string {
  if (!value) return "";
  if (kind === "DATE") return fmtDay(value) || value;
  if (kind === "AMOUNT") return fmtAmount(value);
  if (kind === "RENEWAL") return RENEWAL_LABEL[value] ?? value;
  return value;
}

/** Status words come from the backend; tones follow the design system: a status is colour, icon and word. */
export const STATUS_TONE: Record<ContractStatus, Tone> = {
  READING: "signal",
  NEEDS_TERMS: "caution",
  NO_DATES: "caution",
  NOT_STARTED: "neutral",
  ACTIVE: "positive",
  NOTICE_OPEN: "risk",
  EXPIRING: "caution",
  EXPIRED: "neutral",
};

export const STATUS_ORDER: ContractStatus[] = ["NOTICE_OPEN", "EXPIRING", "ACTIVE", "NOT_STARTED", "NO_DATES", "NEEDS_TERMS", "READING", "EXPIRED"];

export const STAGE_STEPS: { stage: string; label: string }[] = [
  { stage: "READING", label: "Opening the file" },
  { stage: "READING_SCAN", label: "Reading scanned pages" },
  { stage: "EXTRACTING", label: "Finding the key terms" },
  { stage: "CHECKING", label: "Checking each quote against the file" },
];

export const isReading = (stage: string) => ["QUEUED", "READING", "READING_SCAN", "EXTRACTING", "CHECKING"].includes(stage);
