import type { ComponentType } from "react";
import { AlertTriangle, CheckCircle, Circle, Hourglass, XCircle } from "@/components/icons";
import { cn } from "@/lib/utils";
import type { DealStatus } from "@/types/deal";

const TONE = {
  neutral: "bg-surface-2 text-text-secondary",
  positive: "bg-positive-tint text-positive",
  risk: "bg-risk-tint text-risk",
  caution: "bg-caution-tint text-caution",
} as const;

const STATUS: Record<DealStatus, { label: string; tone: keyof typeof TONE; Icon: ComponentType<{ size?: number }> }> = {
  open: { label: "Open", tone: "neutral", Icon: Circle },
  won: { label: "Won", tone: "positive", Icon: CheckCircle },
  lost: { label: "Lost", tone: "risk", Icon: XCircle },
};

function Chip({ tone, Icon, label, className }: { tone: keyof typeof TONE; Icon: ComponentType<{ size?: number }>; label: string; className?: string }) {
  return (
    <span className={cn("inline-flex h-[1.572rem] items-center gap-1 whitespace-nowrap rounded-pill pl-2 pr-2.5 text-xs font-semibold", TONE[tone], className)}>
      <Icon size={14} aria-hidden="true" />
      {label}
    </span>
  );
}

/** A deal's status: always a word and an icon (Open, Won, Lost), never colour alone. */
export function DealStatusBadge({ status, className }: { status: DealStatus; className?: string }) {
  const s = STATUS[status] ?? STATUS.open;
  return <Chip tone={s.tone} Icon={s.Icon} label={s.label} className={className} />;
}

/** Overdue next step and stuck-in-stage marks, as worked out by the server. */
export function DealFlags({ overdue, stuck }: { overdue?: boolean; stuck?: boolean }) {
  if (!overdue && !stuck) return null;
  return (
    <>
      {overdue && <Chip tone="caution" Icon={AlertTriangle} label="Overdue" />}
      {stuck && <Chip tone="caution" Icon={Hourglass} label="Stuck" />}
    </>
  );
}
