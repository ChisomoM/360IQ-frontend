import { fetchData } from "./crud";
import { isNetworkError } from "./captures";
import type { Proposal, ProposalList, ProposalQuery } from "@/types/proposal";

/** The HTTP status of a failed call, when the server answered. */
export function errorStatus(e: unknown): number | undefined {
  return (e as { status?: number } | null | undefined)?.status;
}

/** A message that can be shown to the reviewer. */
export function errorText(e: unknown, fallback: string): string {
  if (isNetworkError(e)) return "No connection. Check your network and try again.";
  return e instanceof Error && e.message ? e.message : fallback;
}

export async function listProposals(q: ProposalQuery = {}): Promise<ProposalList> {
  const query: Record<string, string> = {};
  if (q.status) query.status = q.status;
  if (q.feature) query.feature = q.feature;
  if (q.subject_kind) query.subject_kind = q.subject_kind;
  if (q.subject_id) query.subject_id = q.subject_id;
  if (q.limit) query.limit = String(q.limit);
  if (q.offset) query.offset = String(q.offset);
  const r = (await fetchData("PROPOSALS", "GET", {}, null, query)) as Partial<ProposalList> | undefined;
  return { items: r?.items ?? [], total: r?.total ?? 0 };
}

export async function getProposal(id: string): Promise<Proposal> {
  return await fetchData("PROPOSAL", "GET", { id: encodeURIComponent(id) });
}

/** Stores the reviewer's version without deciding. `null` goes back to what the AI proposed. */
export async function saveProposalEdit(id: string, edited: unknown): Promise<Proposal> {
  return await fetchData("PROPOSAL", "PUT", { id: encodeURIComponent(id) }, { edited });
}

/**
 * Applies the saved version (the edit when there is one, else the AI's content).
 * `reason` is the reviewer's note, which some types require.
 */
export async function approveProposal(id: string, reason?: string): Promise<Proposal> {
  return await fetchData("PROPOSAL_APPROVE", "POST", { id: encodeURIComponent(id) }, reason ? { reason } : {});
}

/** Deletes the proposal for good. */
export async function denyProposal(id: string): Promise<void> {
  await fetchData("PROPOSAL_DENY", "POST", { id: encodeURIComponent(id) }, {});
}
