import { describe, expect, it } from "vitest";
import { amountInput, daysLabel, filledFields, missingFor, nextStageOf, parseAmount, todayISO } from "./deals";
import { asDealExists, asGateBlock, asStageChanged } from "./api/deals";
import { draftToFields, emptyDraft } from "@/components/deals/GateFieldInputs";
import type { Deal, DealMeta, StageConfig } from "@/types/deal";

const stage = (id: string, kind: StageConfig["kind"], required: string[], position = 0): StageConfig => ({
  id, key: id.toUpperCase(), name: id, kind, position, required_fields: required, probability: null, expected_days: null, deal_count: 0,
});

const meta = {
  stages: [stage("new", "OPEN", []), stage("proposal", "OPEN", ["value", "next_step"], 1), stage("won", "WON", ["value", "close_date"], 2), stage("lost", "LOST", ["loss_reason"], 3)],
  gate_fields: [
    { code: "value", label: "Value" },
    { code: "next_step", label: "Next step and date" },
    { code: "close_date", label: "Close date" },
    { code: "loss_reason", label: "Loss reason" },
  ],
} as unknown as DealMeta;

const deal = (over: Partial<Deal> = {}): Deal =>
  ({
    id: "d1", reference: "DEAL-1001", title: "T", company: { id: "c", name: "C" }, main_contact: null, owner: { id: "u", name: "U" },
    stage: { id: "new", key: "NEW", name: "new", kind: "OPEN", position: 0 }, status: "open", amount: null, currency: "ZMW",
    amount_display: "", value_masked: false, base_amount: null, base_amount_display: "", expected_close_date: null, close_date: null,
    next_step: "", next_step_date: null, competitors: [], loss_reason: null, loss_note: "", source: "MANUAL", lead_source: "",
    lead_capture_id: null, external_ref: "", stage_entered_at: "", days_in_stage: 0, expected_days: null, stuck: false,
    next_step_overdue: false, age_days: 0, created_at: "", updated_at: "", ...over,
  }) as Deal;

describe("deal helpers", () => {
  it("parses typed amounts with at most two decimals", () => {
    expect(parseAmount("1,200,000")).toBe(1200000);
    expect(parseAmount("40000.5")).toBe(40000.5);
    expect(parseAmount("")).toBeNull();
    expect(parseAmount("1.005")).toBeNaN();
    expect(parseAmount("ZMW 5")).toBeNaN();
  });

  it("shows amounts with separators in inputs", () => {
    expect(amountInput(1200000)).toBe("1,200,000");
    expect(amountInput(40000.5)).toBe("40,000.5");
    expect(amountInput(null)).toBe("");
  });

  it("says days plainly", () => {
    expect(daysLabel(0)).toBe("today");
    expect(daysLabel(1)).toBe("1 day");
    expect(daysLabel(12)).toBe("12 days");
    expect(todayISO(new Date(2026, 11, 31))).toBe("2026-12-31");
  });

  it("works out what a stage needs from its gate", () => {
    const proposal = meta.stages[1];
    expect(missingFor(deal(), proposal, meta).map((m) => m.label)).toEqual(["Value", "Next step and date"]);
    expect(missingFor(deal({ amount: 5, next_step: "Call", next_step_date: "2026-12-01" }), proposal, meta)).toEqual([]);
    // a masked value is the server's to judge
    expect(missingFor(deal({ value_masked: true, next_step: "Call", next_step_date: "2026-12-01" }), proposal, meta)).toEqual([]);
    expect(missingFor(deal(), meta.stages[3], meta).map((m) => m.field)).toEqual(["loss_reason"]);
    expect(nextStageOf(meta, deal())?.id).toBe("proposal");
    expect(nextStageOf(meta, deal({ stage: { id: "won", key: "WON", name: "won", kind: "WON", position: 2 } }))).toBeNull();
  });

  it("sends only filled fields", () => {
    expect(filledFields({ title: "", next_step: "x", amount: undefined, loss_note: "" })).toEqual({ next_step: "x", loss_note: "" });
  });
});

describe("filling missing fields in place", () => {
  it("turns the draft into move fields", () => {
    const d = { ...emptyDraft("USD"), amount: "40,000.50", next_step: " Send quote ", next_step_date: "2026-12-08", competitors: "A, B,," };
    expect(draftToFields(["value", "next_step", "competitors"], d)).toEqual({
      fields: { amount: 40000.5, currency: "USD", next_step: "Send quote", next_step_date: "2026-12-08", competitors: ["A", "B"] },
    });
  });

  it("refuses a bad amount", () => {
    expect(draftToFields(["value"], { ...emptyDraft(), amount: "12.345" }).error).toBeTruthy();
  });

  it("leaves out fields that were not asked for", () => {
    expect(draftToFields(["close_date"], { ...emptyDraft(), amount: "5", close_date: "2026-12-02" }).fields).toEqual({ close_date: "2026-12-02" });
  });
});

describe("structured API answers", () => {
  const err = (status: number, data: unknown) => Object.assign(new Error("x"), { status, data });
  it("reads a gate block", () => {
    const g = asGateBlock(err(422, { code: "GATE_BLOCKED", stage: { id: "s", name: "Proposal" }, missing: [{ field: "value", label: "Value" }], can_override: true, locked: false }));
    expect(g?.missing[0].field).toBe("value");
    expect(asGateBlock(err(400, {}))).toBeNull();
  });
  it("reads a stale move and a lead that already has a deal", () => {
    expect(asStageChanged(err(409, { code: "STAGE_CHANGED", deal: { id: "d1" } }))?.id).toBe("d1");
    expect(asStageChanged(err(409, { code: "OTHER" }))).toBeNull();
    expect(asDealExists(err(409, { code: "DEAL_EXISTS_FOR_CAPTURE", deal_id: "d2", reference: "DEAL-1002" }))).toEqual({ deal_id: "d2", reference: "DEAL-1002" });
  });
});
