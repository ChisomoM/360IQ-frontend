import { Link } from "react-router-dom";
import { AlertTriangle } from "@/components/icons";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fmtAmount, fmtDay, relDays, STATUS_TONE } from "@/lib/contracts";
import type { Contract } from "@/types/contract";
import { ContractStatusBadge } from "./ContractStatusBadge";
import { LookaheadRing } from "./LookaheadRing";

const NEXT_LABEL: Record<string, string> = { NOTICE: "Notice deadline", EXPIRY: "Ends", START: "Starts" };

function ringTone(c: Contract) {
  const t = STATUS_TONE[c.status];
  return t === "risk" ? "risk" : t === "caution" ? "caution" : "signal";
}

function NextDate({ c }: { c: Contract }) {
  if (!c.next_key_date) return <span className="text-text-muted">None ahead</span>;
  return (
    <span className="block">
      <span className="block text-xs text-text-muted">{NEXT_LABEL[c.next_key_kind] ?? "Next"}</span>
      <span className="whitespace-nowrap font-mono font-semibold text-text-primary">{fmtDay(c.next_key_date)}</span>{" "}
      <span className="text-xs text-text-secondary">{relDays(c.next_key_date)}</span>
    </span>
  );
}

function ToCheck({ c }: { c: Contract }) {
  if (c.pending_count === 0) return null;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-caution">
      <AlertTriangle size={13} aria-hidden="true" /> {c.pending_count} to check
    </span>
  );
}

/** Contracts as a table on wide screens and as cards on phones. */
export function ContractTable({ contracts, showCompany = true }: { contracts: Contract[]; showCompany?: boolean }) {
  return (
    <>
      <ul className="divide-y divide-line xl:hidden">
        {contracts.map((c) => (
          <li key={c.id}>
            <Link to={`/admin/contracts/${c.id}`} className="flex min-w-0 items-start gap-3 px-4 py-4 hover:bg-surface-2 focus-visible:bg-surface-2">
              <LookaheadRing start={c.term_start ?? c.start_date} end={c.end_date} notice={c.notice_deadline} size={44} compact tone={ringTone(c)} />
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="break-words font-semibold text-text-primary">{c.title}</p>
                {showCompany && <p className="break-words text-sm text-text-secondary">{c.company.name}</p>}
                <div className="flex flex-wrap items-center gap-2">
                  <ContractStatusBadge status={c.status} label={c.status_label} />
                  <ToCheck c={c} />
                </div>
                <dl className="grid grid-cols-2 gap-x-3 text-sm">
                  <div>
                    <dt className="text-xs text-text-muted">Notice deadline</dt>
                    <dd className={c.notice_deadline ? "font-mono font-semibold text-text-primary" : "text-text-muted"}>{c.notice_deadline ? fmtDay(c.notice_deadline) : "Not known"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-text-muted">Ends</dt>
                    <dd className={c.end_date ? "font-mono font-semibold text-text-primary" : "text-text-muted"}>{c.end_date ? fmtDay(c.end_date) : "Not known"}</dd>
                  </div>
                </dl>
                {c.next_key_date && <p className="text-xs text-text-secondary">Next: {NEXT_LABEL[c.next_key_kind]?.toLowerCase() ?? "key date"} {relDays(c.next_key_date)}</p>}
              </div>
            </Link>
          </li>
        ))}
      </ul>
      <div className="hidden xl:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Contract</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="whitespace-nowrap">Next key date</TableHead>
              <TableHead className="whitespace-nowrap">Notice deadline</TableHead>
              <TableHead>Ends</TableHead>
              <TableHead className="text-right">Value</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {contracts.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="max-w-[22rem]">
                  <div className="flex items-center gap-3">
                    <LookaheadRing start={c.term_start ?? c.start_date} end={c.end_date} notice={c.notice_deadline} size={36} compact tone={ringTone(c)} />
                    <div className="min-w-0">
                      <Link to={`/admin/contracts/${c.id}`} className="block truncate font-semibold text-text-primary hover:text-signal-text hover:underline">
                        {c.title}
                      </Link>
                      {showCompany && <span className="block truncate text-sm text-text-secondary">{c.company.name}</span>}
                      <ToCheck c={c} />
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <ContractStatusBadge status={c.status} label={c.status_label} />
                </TableCell>
                <TableCell>
                  <NextDate c={c} />
                </TableCell>
                <TableCell className="whitespace-nowrap font-mono">{c.notice_deadline ? fmtDay(c.notice_deadline) : <span className="font-sans text-text-muted">Not known</span>}</TableCell>
                <TableCell className="whitespace-nowrap font-mono">{c.end_date ? fmtDay(c.end_date) : <span className="font-sans text-text-muted">Not known</span>}</TableCell>
                <TableCell className="whitespace-nowrap text-right font-mono">{c.contract_value ? fmtAmount(c.contract_value) : <span className="font-sans text-text-muted">–</span>}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
