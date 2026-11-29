// The sources behind a proposal. Titles, quotes and addresses come from outside 360IQ:
// they are rendered as plain text, and only http and https addresses become links.

import { Link } from "react-router-dom";
import { ExternalLink, FileText, Globe, HelpCircle, User } from "@/components/icons";
import { formatDate } from "@/lib/format";
import { fieldLabel, safeHttpUrl } from "./labels";
import type { EvidenceKind, ProposalEvidence } from "@/types/proposal";

const KIND: Record<EvidenceKind, { label: string; Icon: typeof Globe }> = {
  WEB: { label: "Web page", Icon: Globe },
  DOCUMENT: { label: "Document", Icon: FileText },
  PROFILE: { label: "Profile", Icon: User },
};

function KindLabel({ kind }: { kind: EvidenceKind }) {
  const { label, Icon } = KIND[kind] ?? { label: "Other source", Icon: HelpCircle };
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-secondary">
      <Icon size={16} /> {label}
    </span>
  );
}

const linkClass = "inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-signal-text hover:underline";

function Source({ ev }: { ev: ProposalEvidence }) {
  if (ev.kind === "WEB") {
    const href = safeHttpUrl(ev.url);
    return (
      <div className="min-w-0 space-y-1">
        {ev.url && <p className="font-mono text-xs text-text-muted [overflow-wrap:anywhere]">{href ?? ev.url}</p>}
        {href ? (
          <a href={href} target="_blank" rel="noopener noreferrer" className={linkClass}>
            Open web page <ExternalLink size={16} />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        ) : (
          <p className="text-xs font-semibold text-caution">This address is not a normal web link, so it cannot be opened from here.</p>
        )}
      </div>
    );
  }
  if (ev.kind === "DOCUMENT") {
    const where = [ev.version ? `Version ${ev.version}` : "", ev.page ? `Page ${ev.page}` : ""].filter(Boolean).join(" · ");
    return (
      <div className="min-w-0 space-y-1">
        {where && <p className="text-xs text-text-muted">{where}</p>}
        {ev.document_id && (
          <Link to={`/admin/documents/${encodeURIComponent(ev.document_id)}`} target="_blank" rel="noopener noreferrer" className={linkClass}>
            Open document <ExternalLink size={16} />
            <span className="sr-only">(opens in a new tab)</span>
          </Link>
        )}
      </div>
    );
  }
  if (ev.field) return <p className="text-xs text-text-muted [overflow-wrap:anywhere]">Profile field: {fieldLabel(ev.field)}</p>;
  return null;
}

export function EvidenceList({ evidence }: { evidence: ProposalEvidence[] }) {
  if (evidence.length === 0) return <p className="text-sm text-text-muted">No evidence was attached.</p>;
  return (
    <ol className="min-w-0 space-y-3">
      {evidence.map((ev, i) => (
        <li key={i} className="min-w-0 space-y-2 rounded-md border border-line p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <KindLabel kind={ev.kind} />
            <span className="font-mono text-xs text-text-muted">
              {i + 1} of {evidence.length}
            </span>
          </div>
          {ev.title && <p className="text-sm font-semibold text-text-primary [overflow-wrap:anywhere]">{ev.title}</p>}
          {(ev.publisher || ev.published_at || ev.retrieved_at) && (
            <p className="text-xs text-text-muted [overflow-wrap:anywhere]">
              {[ev.publisher, ev.published_at ? `Published ${formatDate(ev.published_at)}` : "", ev.retrieved_at ? `Read ${formatDate(ev.retrieved_at)}` : ""]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
          {ev.quote ? (
            <blockquote className="whitespace-pre-wrap border-l-2 border-line-strong pl-3 text-sm text-text-primary [overflow-wrap:anywhere]">{ev.quote}</blockquote>
          ) : (
            <p className="text-xs text-text-muted">No quote given.</p>
          )}
          <Source ev={ev} />
        </li>
      ))}
    </ol>
  );
}
