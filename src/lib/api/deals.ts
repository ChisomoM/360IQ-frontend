import { fetchData } from "./crud";
import type { Interaction } from "@/types/profile";
import type { DealDetail, DealFields, DealFilters, DealMeta, DealPage, DealSummary, GateBlock } from "@/types/deal";

/** Deals API (backend/docs/DEALS_API.md). */

function clean(filters: DealFilters): Record<string, string> {
  const q: Record<string, string> = {};
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "" && v !== "ALL") q[k] = String(v);
  });
  return q;
}

export async function getDealMeta(): Promise<DealMeta> {
  return await fetchData("DEALS_META", "GET");
}

export async function getDealSettings(): Promise<DealMeta> {
  return await fetchData("DEALS_SETTINGS", "GET");
}

export async function listDeals(filters: DealFilters = {}): Promise<DealPage> {
  const res = await fetchData("DEALS", "GET", {}, null, clean(filters));
  return { items: Array.isArray(res?.items) ? res.items : [], total: res?.total ?? 0, page: res?.page ?? 1, page_size: res?.page_size ?? 50 };
}

export async function getDealSummary(filters: DealFilters = {}): Promise<DealSummary> {
  return await fetchData("DEALS_SUMMARY", "GET", {}, null, clean(filters));
}

/** poll = true for refreshes, which are not recorded as a view in the audit log. */
export async function getDeal(id: string, poll = false): Promise<DealDetail> {
  return await fetchData("DEAL", "GET", { id }, null, poll ? { poll: "1" } : {});
}

export interface CreateDealBody extends DealFields {
  title: string;
  company_id?: string;
  capture_id?: string;
  source: "COMPANY" | "CAPTURE" | "TRAJECTORY" | "BOARD" | "MANUAL";
  stage_id?: string;
  main_contact_id?: string;
  committee?: { contact_id: string; role?: string }[];
  client_key: string;
  allow_duplicate?: boolean;
}

export async function createDeal(body: CreateDealBody): Promise<DealDetail> {
  return await fetchData("DEALS", "POST", {}, body);
}

export async function updateDeal(id: string, fields: DealFields): Promise<DealDetail> {
  return await fetchData("DEAL", "PATCH", { id }, fields);
}

export async function deleteDeal(id: string): Promise<void> {
  await fetchData("DEAL", "DELETE", { id });
}

export async function moveDeal(
  id: string,
  body: { stage_id: string; from_stage_id: string; fields?: DealFields; override_reason?: string },
): Promise<DealDetail> {
  return await fetchData("DEAL_MOVE", "POST", { id }, body);
}

export async function addCommitteeMember(id: string, body: { contact_id: string; role?: string; is_main?: boolean }): Promise<DealDetail> {
  return await fetchData("DEAL_CONTACTS", "POST", { id }, body);
}

export async function updateCommitteeMember(id: string, contactId: string, body: { role?: string; is_main?: boolean }): Promise<DealDetail> {
  return await fetchData("DEAL_CONTACT", "PATCH", { id, contactId }, body);
}

export async function removeCommitteeMember(id: string, contactId: string): Promise<DealDetail> {
  return await fetchData("DEAL_CONTACT", "DELETE", { id, contactId });
}

export async function listDealTimeline(id: string, page: number, pageSize: number): Promise<{ items: Interaction[]; total: number }> {
  const res = await fetchData("DEAL_TIMELINE", "GET", { id }, null, { page: String(page), page_size: String(pageSize) });
  return { items: Array.isArray(res?.items) ? res.items : [], total: res?.total ?? 0 };
}

export async function addDealNote(id: string, body: { kind: string; summary: string; contact_id?: string }): Promise<void> {
  await fetchData("DEAL_NOTES", "POST", { id }, body);
}

// ---- settings (deals.configure) ----

export async function addStage(body: { name: string; after_stage_id?: string; required_fields?: string[]; probability?: number | null; expected_days?: number | null }): Promise<DealMeta> {
  return await fetchData("DEAL_STAGES", "POST", {}, body);
}

export async function updateStage(stageId: string, body: { name?: string; required_fields?: string[]; probability?: number; expected_days?: number }): Promise<DealMeta> {
  return await fetchData("DEAL_STAGE", "PUT", { stageId }, body);
}

export async function reorderStages(stageIds: string[]): Promise<DealMeta> {
  return await fetchData("DEAL_STAGES_ORDER", "PUT", {}, { stage_ids: stageIds });
}

export async function removeStage(stageId: string, moveToStageId?: string): Promise<DealMeta> {
  return await fetchData("DEAL_STAGE", "DELETE", { stageId }, moveToStageId ? { move_to_stage_id: moveToStageId } : null);
}

export async function addLossReason(label: string): Promise<DealMeta> {
  return await fetchData("DEAL_LOSS_REASONS", "POST", {}, { label });
}

export async function updateLossReason(reasonId: string, body: { label?: string; archived?: boolean }): Promise<DealMeta> {
  return await fetchData("DEAL_LOSS_REASON", "PUT", { reasonId }, body);
}

export async function setRate(body: { currency: string; rate: number; effective_date: string }): Promise<DealMeta> {
  return await fetchData("DEAL_RATES", "POST", {}, body);
}

export async function removeRate(rateId: string): Promise<DealMeta> {
  return await fetchData("DEAL_RATE", "DELETE", { rateId });
}

// ---- structured errors ----

interface ApiError extends Error {
  status?: number;
  data?: unknown;
}

/** The missing-fields answer of a move or edit the stage gate refuses, or null. */
export function asGateBlock(e: unknown): GateBlock | null {
  const err = e as ApiError;
  const d = err?.data as GateBlock | undefined;
  return err?.status === 422 && d?.code === "GATE_BLOCKED" ? d : null;
}

/** A move from a stage the deal has left: the deal as it is now, or null. */
export function asStageChanged(e: unknown): DealDetail | null {
  const err = e as ApiError;
  const d = err?.data as { code?: string; deal?: DealDetail } | undefined;
  return err?.status === 409 && d?.code === "STAGE_CHANGED" && d.deal ? d.deal : null;
}

/** A create for a lead that already has an open deal: that deal, or null. */
export function asDealExists(e: unknown): { deal_id: string; reference: string } | null {
  const err = e as ApiError;
  const d = err?.data as { code?: string; deal_id?: string; reference?: string } | undefined;
  return err?.status === 409 && d?.code === "DEAL_EXISTS_FOR_CAPTURE" && d.deal_id ? { deal_id: d.deal_id, reference: d.reference ?? "" } : null;
}

/** A key that makes a create safe to retry on a flaky network. */
export function newClientKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `k${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

/** Fired after a change, so lists and boards refresh. */
export const DEALS_CHANGED = "deals:changed";
export const notifyDealsChanged = () => window.dispatchEvent(new Event(DEALS_CHANGED));
