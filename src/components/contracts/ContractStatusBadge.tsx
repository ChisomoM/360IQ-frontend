import type { ComponentType } from "react";
import { AlertTriangle, Calendar, CalendarClock, CheckCircle, ClipboardList, Clock, Hourglass, XCircle } from "@/components/icons";
import { STATUS_TONE } from "@/lib/contracts";
import { cn } from "@/lib/utils";
import type { ContractStatus } from "@/types/contract";

const TONE_CLASS = {
  neutral: "bg-surface-2 text-text-secondary",
  signal: "bg-signal-tint text-signal-text",
  risk: "bg-risk-tint text-risk",
  caution: "bg-caution-tint text-caution",
  positive: "bg-positive-tint text-positive",
} as const;

const ICON: Record<ContractStatus, ComponentType<{ size?: number; className?: string }>> = {
  READING: Hourglass,
  NEEDS_TERMS: ClipboardList,
  NO_DATES: Calendar,
  NOT_STARTED: CalendarClock,
  ACTIVE: CheckCircle,
  NOTICE_OPEN: AlertTriangle,
  EXPIRING: Clock,
  EXPIRED: XCircle,
};

/** A contract's status: always a word and an icon, never colour alone. */
export function ContractStatusBadge({ status, label, className }: { status: ContractStatus; label: string; className?: string }) {
  const Icon = ICON[status] ?? Calendar;
  return (
    <span
      className={cn(
        "inline-flex h-[1.572rem] items-center gap-1 whitespace-nowrap rounded-pill pl-2 pr-2.5 text-xs font-semibold",
        TONE_CLASS[STATUS_TONE[status] ?? "neutral"],
        className,
      )}
    >
      <Icon size={14} aria-hidden="true" />
      {label}
    </span>
  );
}
