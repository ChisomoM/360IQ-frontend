// One source of a finding or of a research step. Titles and addresses come from outside
// 360IQ: they are rendered as plain text, and only http and https addresses become links.

import { Link } from "react-router-dom";
import { ExternalLink } from "@/components/icons";
import { safeHttpUrl } from "@/components/proposals/labels";
import { formatDate } from "@/lib/format";
import type { ResearchSource } from "@/types/research";

const linkClass = "inline-flex min-h-10 min-w-0 items-center gap-1.5 text-sm font-semibold text-signal-text hover:underline";

export function SourceItem({ source: s }: { source: ResearchSource }) {
  const href = s.document_id ? null : safeHttpUrl(s.url);
  const name = s.title || (s.document_id ? "Document" : s.url) || "Source with no title";
  const about = [
    s.publisher,
    s.page ? `Page ${s.page}` : "",
    s.published_at ? `Published ${formatDate(s.published_at)}` : "",
    s.retrieved_at ? `Read ${formatDate(s.retrieved_at)}` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <li className="min-w-0">
      {s.document_id ? (
        <Link to={`/admin/documents/${encodeURIComponent(s.document_id)}`} target="_blank" rel="noopener noreferrer" className={linkClass}>
          <span className="min-w-0 [overflow-wrap:anywhere]">{name}</span>
          <ExternalLink size={16} className="shrink-0" />
          <span className="sr-only">(opens in a new tab)</span>
        </Link>
      ) : href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className={linkClass}>
          <span className="min-w-0 [overflow-wrap:anywhere]">{name}</span>
          <ExternalLink size={16} className="shrink-0" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      ) : (
        <p className="text-sm font-semibold text-text-primary [overflow-wrap:anywhere]">{name}</p>
      )}
      {href && <p className="font-mono text-xs text-text-muted [overflow-wrap:anywhere]">{href}</p>}
      {!href && !s.document_id && s.url && (
        <>
          <p className="font-mono text-xs text-text-muted [overflow-wrap:anywhere]">{s.url}</p>
          <p className="text-xs font-semibold text-caution">This address is not a normal web link, so it cannot be opened from here.</p>
        </>
      )}
      {about && <p className="text-xs text-text-muted [overflow-wrap:anywhere]">{about}</p>}
    </li>
  );
}
