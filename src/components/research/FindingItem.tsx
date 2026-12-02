// One finding of a report section. Everything comes from outside 360IQ and is plain text.

import { Circle, HelpCircle } from "@/components/icons";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { dayText } from "@/components/proposals/researchLabels";
import type { ResearchFinding, ResearchTone } from "@/types/research";
import { SourceItem } from "./SourceItem";

/** The tone as a word and an icon, so it does not depend on colour. */
function ToneBadge({ tone }: { tone: ResearchTone }) {
  if (tone === "POSITIVE") return <StatusBadge tone="positive" label="Positive" />;
  if (tone === "NEGATIVE") return <StatusBadge tone="risk" label="Negative" />;
  return (
    <StatusBadge tone="neutral">
      <Circle size={14} /> Neutral
    </StatusBadge>
  );
}

export function FindingItem({ finding, social }: { finding: ResearchFinding; /** from the social media section */ social: boolean }) {
  return (
    <li className="min-w-0 space-y-2 py-4 first:pt-0 last:pb-0">
      <h3 className="text-base font-semibold text-text-primary [overflow-wrap:anywhere]">{finding.title}</h3>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <ToneBadge tone={finding.tone} />
        {/* caution colours on a neutral badge, so its icon says "doubt" and not "waiting" */}
        {!finding.verified && (
          <StatusBadge tone="neutral" className="bg-caution-tint text-caution">
            <HelpCircle size={14} /> {social ? "Not verified, headline only" : "Not verified"}
          </StatusBadge>
        )}
        <span className="font-mono text-xs text-text-muted">{finding.occurred_on ? dayText(finding.occurred_on) : "No date given"}</span>
      </div>
      {finding.detail && <p className="max-w-[75ch] whitespace-pre-wrap text-sm text-text-primary [overflow-wrap:anywhere]">{finding.detail}</p>}
      {finding.sources.length > 0 && (
        <ul className="min-w-0 space-y-1" aria-label="Sources">
          {finding.sources.map((s, i) => (
            <SourceItem key={i} source={s} />
          ))}
        </ul>
      )}
    </li>
  );
}
