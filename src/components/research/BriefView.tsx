// "For you": what the findings mean for the user's own organisation. Plain text only.

import type { ReactNode } from "react";
import type { ResearchBrief } from "@/types/research";

const textClass = "max-w-[75ch] whitespace-pre-wrap text-base text-text-primary [overflow-wrap:anywhere]";

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="min-w-0 space-y-1">
      <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
      {children}
    </section>
  );
}

function TextPart({ title, value }: { title: string; value: string }) {
  if (!value) return null;
  return (
    <Part title={title}>
      <p className={textClass}>{value}</p>
    </Part>
  );
}

export function BriefView({ brief }: { brief: ResearchBrief }) {
  return (
    <div className="min-w-0 space-y-4">
      <TextPart title="Overview" value={brief.overview} />
      <TextPart title="How this company fits" value={brief.fit} />
      <TextPart title="Connections" value={brief.connections} />
      <TextPart title="How to open the conversation" value={brief.opening} />
      {brief.next_steps.length > 0 && (
        <Part title="Next steps">
          <ol className="max-w-[75ch] list-decimal space-y-1 pl-5 text-base text-text-primary">
            {brief.next_steps.map((step, i) => (
              <li key={i} className="[overflow-wrap:anywhere]">
                {step}
              </li>
            ))}
          </ol>
        </Part>
      )}
      <TextPart title="Assumptions made" value={brief.assumptions} />
    </div>
  );
}
