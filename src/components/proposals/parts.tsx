// Shared building blocks for the AI suggestion screens. Colours come only from the 360IQ tokens.

import { AlertTriangle, ChevronDown, ChevronUp, Circle, HelpCircle, History, Lock, XCircle } from "@/components/icons";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { labelOf } from "@/components/profiles/ui";
import type { ConfidenceBand, ProposalStatus } from "@/types/proposal";

/** Status is always a word and an icon. */
export function ProposalStatusBadge({ status }: { status: ProposalStatus }) {
  switch (status) {
    case "PROPOSED":
      // the caution and positive tones bring their own icon
      return <StatusBadge tone="caution" label="Waiting for review" />;
    case "APPROVED":
      return <StatusBadge tone="positive" label="Approved" />;
    case "DENIED":
      return (
        <StatusBadge tone="neutral">
          <XCircle size={14} /> Denied
        </StatusBadge>
      );
    case "SUPERSEDED":
      return (
        <StatusBadge tone="neutral">
          <History size={14} /> Replaced
        </StatusBadge>
      );
    default:
      return (
        <StatusBadge tone="neutral">
          <HelpCircle size={14} /> {labelOf(status) || "Unknown"}
        </StatusBadge>
      );
  }
}

// one neutral colour for every band: it is the AI's estimate, not a verdict
const BAND: Record<ConfidenceBand, { word: string; Icon: typeof Circle }> = {
  HIGH: { word: "High", Icon: ChevronUp },
  MEDIUM: { word: "Medium", Icon: Circle },
  LOW: { word: "Low", Icon: ChevronDown },
};

/** The AI's own confidence as a band with its reason. Advisory only. */
export function ConfidencePanel({ band, reason, model }: { band: ConfidenceBand; reason: string; model: string }) {
  const { word, Icon } = BAND[band] ?? { word: "Not given", Icon: HelpCircle };
  return (
    <div className="min-w-0 space-y-2">
      <p className="inline-flex items-center gap-2 rounded-pill bg-surface-2 py-1 pl-2.5 pr-3 text-sm font-semibold text-text-primary">
        <Icon size={16} /> {word} confidence
      </p>
      <p className="whitespace-pre-wrap text-sm text-text-primary [overflow-wrap:anywhere]">{reason || "No reason was given."}</p>
      <p className="text-xs text-text-muted [overflow-wrap:anywhere]">
        This is the AI's own estimate and is for guidance only. Check the evidence before you decide.
        {model ? ` Model: ${model}.` : ""}
      </p>
    </div>
  );
}

/** Notes the server added after checking the proposal. */
export function WarningList({ warnings }: { warnings: string[] }) {
  return (
    <ul className="space-y-2">
      {warnings.map((w, i) => (
        <li key={i} className="flex items-start gap-2 rounded-md bg-caution-tint px-3 py-2 text-sm text-caution">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span className="min-w-0 [overflow-wrap:anywhere]">{w}</span>
        </li>
      ))}
    </ul>
  );
}

export function ForbiddenState() {
  return (
    <EmptyState
      icon={<Lock size={24} />}
      title="You do not have access"
      description="Your account cannot review AI suggestions. Ask an administrator if you need this."
    />
  );
}
