import { Link } from "react-router-dom";
import { AlertTriangle, ChevronRight, FileText, PenLine } from "@/components/icons";
import { fmtTime } from "@/components/captures/parts";
import { ProposalStatusBadge } from "./parts";
import { hasEdit, subjectLabel, typeLabel } from "./labels";
import type { Proposal } from "@/types/proposal";

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * One row of the inbox. Confidence is left off on purpose: the reviewer sees it only on the
 * detail page, after the evidence.
 */
export function ProposalCard({ proposal: p }: { proposal: Proposal }) {
  return (
    <li className="min-w-0">
      <Link to={`/admin/proposals/${p.id}`} className="flex min-w-0 items-center gap-3 px-4 py-4 hover:bg-surface-2 focus-visible:outline-offset-[-2px] sm:px-6">
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="text-xs font-semibold text-text-muted [overflow-wrap:anywhere]">
            {typeLabel(p.type)}
            {p.subject_kind ? ` · About: ${subjectLabel(p.subject_kind)}` : ""}
          </p>
          <p className="text-base font-semibold text-text-primary [overflow-wrap:anywhere]">{p.summary}</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-secondary">
            <ProposalStatusBadge status={p.status} />
            <span className="inline-flex items-center gap-1">
              <FileText size={14} /> {count(p.evidence.length, "source item")}
            </span>
            {p.warnings.length > 0 && (
              <span className="inline-flex items-center gap-1 font-semibold text-caution">
                <AlertTriangle size={14} /> {count(p.warnings.length, "warning")}
              </span>
            )}
            {hasEdit(p) && (
              <span className="inline-flex items-center gap-1">
                <PenLine size={14} /> Edited
              </span>
            )}
            <span className="font-mono">{fmtTime(p.created_at)}</span>
          </div>
        </div>
        <ChevronRight size={18} className="shrink-0 text-text-muted" />
      </Link>
    </li>
  );
}
