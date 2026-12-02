// Words and editing rules for the research proposal types. Every content value is a string.

import { labelOf } from "@/components/profiles/ui";
import { formatDate } from "@/lib/format";
import type { EditorHints, FieldHint } from "./contentEdit";

/** "2026-03-05" -> "5 Mar 2026", read as a calendar date so no time zone can move it. */
export function dayText(v: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return v;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  // a date that does not exist is shown as written
  return d.getDate() === Number(m[3]) ? formatDate(d) : v;
}

/** The fields a research.field suggestion may change. */
const DETAIL_FIELDS = [
  "legal_name",
  "registration_number",
  "website",
  "industry",
  "size_band",
  "address",
  "district",
  "province",
  "country",
] as const;

/** The fields a research.note suggestion may change: only some people may see them. */
const NOTE_FIELDS = ["background_notes", "reputation_notes"] as const;

export type CompanyField = (typeof DETAIL_FIELDS)[number] | (typeof NOTE_FIELDS)[number];

const COMPANY_FIELD_LABEL: Record<CompanyField, string> = {
  legal_name: "Legal name",
  registration_number: "Registration number",
  website: "Website",
  industry: "Industry",
  size_band: "Company size",
  address: "Address",
  district: "District",
  province: "Province",
  country: "Country",
  background_notes: "Background",
  reputation_notes: "Reputation",
};

export function isCompanyField(v: unknown): v is CompanyField {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(COMPANY_FIELD_LABEL, v);
}

export function companyFieldLabel(v: string): string {
  return isCompanyField(v) ? COMPANY_FIELD_LABEL[v] : labelOf(v);
}

const SIZE_BANDS = ["1-10", "11-50", "51-200", "201-500", "501-1000", "1000+"];

export const SIGNAL_TYPE_LABEL: Record<string, string> = {
  COMPANY_DETAIL: "Company detail",
  NEED: "Need",
  BUDGET: "Budget",
  TIMELINE: "Timeline",
  CONNECTION: "Connection",
  NOTE: "Note",
};

function hints(order: string[], fields: Record<string, FieldHint>): EditorHints {
  return { order, field: (key) => (Object.prototype.hasOwnProperty.call(fields, key) ? fields[key] : undefined) };
}

/** research.field and research.note share their shape; only the fields and the value box differ. */
function companyFieldHints(fields: readonly CompanyField[], value: (field: unknown) => FieldHint): EditorHints {
  return {
    order: ["field", "value", "change_note"],
    field: (key, current) => {
      if (key === "field") return { label: "Company field", options: fields.map((f) => ({ value: f, label: COMPANY_FIELD_LABEL[f] })) };
      if (key === "change_note") return { label: "What changed", multiline: true };
      return key === "value" ? value(current.field) : undefined;
    },
  };
}

export const FIELD_HINTS = companyFieldHints(DETAIL_FIELDS, (field) =>
  field === "size_band"
    ? { label: "Suggested value", options: SIZE_BANDS.map((b) => ({ value: b, label: `${b} people` })) }
    : { label: "Suggested value", multiline: field === "address" }
);

export const NOTE_HINTS = companyFieldHints(NOTE_FIELDS, () => ({ label: "Full new text (replaces what is recorded)", multiline: true, rows: 10 }));

export const PERSON_HINTS: EditorHints = hints(["first_name", "last_name", "job_title", "department", "start_date", "note"], {
  first_name: { label: "First name" },
  last_name: { label: "Last name" },
  job_title: { label: "Job title" },
  department: { label: "Department" },
  start_date: { label: "Start date", date: true },
  note: { label: "Note", multiline: true },
});

export const CONTACT_HINTS: EditorHints = hints(["first_name", "last_name", "job_title", "email", "phone", "profile_url", "note"], {
  first_name: { label: "First name" },
  last_name: { label: "Last name" },
  job_title: { label: "Job title" },
  email: { label: "Work email" },
  phone: { label: "Work phone" },
  profile_url: { label: "LinkedIn profile address" },
  note: { label: "Note", multiline: true },
});

export const SIGNAL_HINTS: EditorHints =hints(["signal_type", "value", "occurred_on"], {
  signal_type: { label: "Kind of signal", options: Object.entries(SIGNAL_TYPE_LABEL).map(([value, label]) => ({ value, label })) },
  value: { label: "What was found", multiline: true },
  occurred_on: { label: "Date it happened", date: true },
});

export const PEP_HINTS: EditorHints = hints(["person_name", "position", "organisation", "jurisdiction", "match_basis"], {
  person_name: { label: "Person name" },
  position: { label: "Public position" },
  organisation: { label: "Organisation" },
  jurisdiction: { label: "Country or area" },
  match_basis: { label: "Why this may be the same person", multiline: true },
});
