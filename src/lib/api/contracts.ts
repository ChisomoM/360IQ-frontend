import { fetchData } from "./crud";
import type { Contract, ContractAlert, ContractMeta } from "@/types/contract";

/** ContractIQ API. Files are uploaded through the existing /documents flow first. */

export async function getContractMeta(): Promise<ContractMeta> {
  return await fetchData("CONTRACTS_META", "GET");
}

export interface ContractFilters {
  company_id?: string;
  status?: string;
  q?: string;
}

export async function listContracts(filters: ContractFilters = {}): Promise<Contract[]> {
  const query: Record<string, string> = {};
  Object.entries(filters).forEach(([k, v]) => {
    if (v && v !== "ALL") query[k] = v;
  });
  const res = await fetchData("CONTRACTS", "GET", {}, null, query);
  return Array.isArray(res) ? res : [];
}

/** poll = true for automatic refreshes, which are not recorded as a view in the audit log. */
export async function getContract(id: string, poll = false): Promise<Contract> {
  return await fetchData("CONTRACT", "GET", { id }, null, poll ? { poll: "1" } : {});
}

/** Uploads the file as a document (the existing flow), then puts the contract layer on it. */
export async function uploadContractDocument(file: File, title: string, visibility: "restricted" | "public"): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  form.append("title", title);
  form.append("description", "Contract added in ContractIQ");
  form.append("document_type", "contract");
  form.append("category", "legal");
  form.append("visibility_level", visibility);
  const doc = await fetchData("DOCUMENTS", "POST", {}, form);
  if (!doc?.id) throw new Error("The file was not saved. Try again.");
  return doc.id as string;
}

export async function createContract(body: {
  document_id: string;
  account_id: string;
  signer_ids: string[];
  deal_id?: string;
  /** the linked deal (the deal picker) */
  deal_ref?: string;
  title?: string;
}): Promise<Contract> {
  return await fetchData("CONTRACTS", "POST", {}, body);
}

/** deal_ref links the contract to a deal; "" unlinks it. */
export async function updateContract(id: string, body: { title?: string; deal_id?: string; deal_ref?: string; signer_ids?: string[] }): Promise<Contract> {
  return await fetchData("CONTRACT", "PUT", { id }, body);
}

export async function rereadContract(id: string): Promise<Contract> {
  return await fetchData("CONTRACT_REREAD", "POST", { id }, {});
}

export async function confirmTerm(id: string, termId: string): Promise<Contract> {
  return await fetchData("CONTRACT_TERM_CONFIRM", "POST", { id, termId }, {});
}

export async function editTerm(id: string, termId: string, value: string): Promise<Contract> {
  return await fetchData("CONTRACT_TERM", "PUT", { id, termId }, { value });
}

export async function rejectTerm(id: string, termId: string): Promise<Contract> {
  return await fetchData("CONTRACT_TERM_REJECT", "POST", { id, termId }, {});
}

export async function addTerm(id: string, body: { key: string; value: string; quote?: string; page?: number; clause?: string }): Promise<Contract> {
  return await fetchData("CONTRACT_TERMS", "POST", { id }, body);
}

export async function listContractAlerts(limit = 50): Promise<{ alerts: ContractAlert[]; unread: number }> {
  const res = await fetchData("CONTRACT_ALERTS", "GET", {}, null, { limit: String(limit) });
  return { alerts: Array.isArray(res?.alerts) ? res.alerts : [], unread: typeof res?.unread === "number" ? res.unread : 0 };
}

export async function markContractAlertRead(alertId: string): Promise<void> {
  await fetchData("CONTRACT_ALERT_READ", "POST", { alertId }, {});
}

/** Fired after a change, so the nav badge and lists refresh. */
export const CONTRACTS_CHANGED = "contractiq:changed";
export const notifyContractsChanged = () => window.dispatchEvent(new Event(CONTRACTS_CHANGED));
