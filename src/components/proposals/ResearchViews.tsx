// Read-only views of the research proposal types. Everything is rendered as plain text.

import type { ReactNode } from "react";
import { AlertTriangle } from "@/components/icons";
import { formatDate } from "@/lib/format";
import type { Company } from "@/types/profile";
import { ContentView } from "./ContentView";
import { isRecord } from "./contentEdit";
import { SIGNAL_TYPE_LABEL, companyFieldLabel, isCompanyField } from "./researchLabels";
import { fieldLabel } from "./labels";

export interface ProposalViewProps {
  content: unknown;
  /** The company the suggestion is about, as it is now. Left out when it is not known. */
  company?: Company | null;
}

const text = (v: unknown): string => (typeof v === "string" ? v : "");

/** "2026-03-05" -> "5 Mar 2026", read as a calendar date so no time zone can move it. */
function dayText(v: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return v;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  // a date that does not exist is shown as written
  return d.getDate() === Number(m[3]) ? formatDate(d) : v;
}

function Plain({ value, empty = "Not given" }: { value: string; empty?: string }) {
  return value ? (
    <p className="whitespace-pre-wrap text-base text-text-primary [overflow-wrap:anywhere]">{value}</p>
  ) : (
    <p className="text-sm text-text-muted">{empty}</p>
  );
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-1">
      <dt className="text-xs font-semibold text-text-muted">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

/** Values this view does not know about are still shown: approving applies all of them. */
function Others({ content, known }: { content: Record<string, unknown>; known: string[] }) {
  return (
    <>
      {Object.entries(content)
        .filter(([k]) => !known.includes(k))
        .map(([k, v]) => (
          <Item key={k} label={fieldLabel(k)}>
            <ContentView value={v} depth={1} />
          </Item>
        ))}
    </>
  );
}

/** A known value that is not a string falls back to the generic view, so it is not shown as empty. */
function Value({ value, format }: { value: unknown; format?: (s: string) => string }) {
  if (value !== undefined && value !== null && typeof value !== "string") return <ContentView value={value} depth={1} />;
  const s = text(value);
  return <Plain value={s && format ? format(s) : s} />;
}

const SENSITIVE_FIELDS = new Set(["background_notes", "reputation_notes"]);

const sizedFor = (field: string) => (s: string) => (field === "size_band" ? `${s} people` : s);

/** What is recorded in the field today. Nothing is shown when the company or field is not known. */
function CurrentValue({ company, field }: { company?: Company | null; field: string }) {
  if (!company || !isCompanyField(field)) return null;
  const hidden = company.sensitive_masked && SENSITIVE_FIELDS.has(field);
  const now = company[field] ?? "";
  return (
    <div className="min-w-0 space-y-1 rounded-md border border-line p-3">
      <dt className="text-xs font-semibold text-text-muted">On the company now</dt>
      <dd className="min-w-0">
        {hidden ? <p className="text-sm text-text-muted">Hidden by your access level</p> : <Plain value={now ? sizedFor(field)(now) : ""} empty="Not known yet" />}
      </dd>
    </div>
  );
}

function ReplaceNotice() {
  return (
    <div className="flex items-start gap-2 rounded-md bg-caution-tint px-3 py-2 text-sm text-caution">
      <AlertTriangle size={16} className="mt-0.5 shrink-0" />
      <p className="min-w-0">
        <strong className="font-semibold">Replaces the whole field.</strong> The full new text takes the place of what is recorded. It is not added to it.
      </p>
    </div>
  );
}

/** The shared view of research.field and research.note. Short values sit side by side; notes are stacked. */
function CompanyFieldView({ content, company, stacked }: ProposalViewProps & { stacked?: boolean }) {
  if (!isRecord(content)) return <ContentView value={content} />;
  const field = text(content.field);
  const compare = Boolean(company) && isCompanyField(field);

  return (
    <dl className="min-w-0 space-y-3">
      <Item label="Company field">
        <Plain value={field ? companyFieldLabel(field) : ""} />
      </Item>
      <div className={compare ? `grid min-w-0 grid-cols-1 gap-3 ${stacked ? "" : "sm:grid-cols-2"}` : "min-w-0"}>
        <CurrentValue company={company} field={field} />
        <div className={compare ? "min-w-0 space-y-1 rounded-md border border-line-strong p-3" : "min-w-0 space-y-1"}>
          <dt className="text-xs font-semibold text-text-muted">{stacked ? "Full new text" : "Suggested value"}</dt>
          <dd className="min-w-0">
            <Value value={content.value} format={sizedFor(field)} />
          </dd>
        </div>
      </div>
      <Item label="What changed">
        <Value value={content.change_note} />
      </Item>
      <Others content={content} known={["field", "value", "change_note"]} />
    </dl>
  );
}

export function ResearchFieldView(props: ProposalViewProps) {
  return <CompanyFieldView {...props} />;
}

export function ResearchNoteView(props: ProposalViewProps) {
  return (
    <div className="min-w-0 space-y-3">
      <ReplaceNotice />
      <CompanyFieldView {...props} stacked />
    </div>
  );
}

/** Shown above the note editor, so the text being replaced stays in sight. */
export function ResearchNoteEditingContext({ content, company }: ProposalViewProps) {
  return (
    <div className="min-w-0 space-y-3">
      <ReplaceNotice />
      <dl className="min-w-0">
        <CurrentValue company={company} field={isRecord(content) ? text(content.field) : ""} />
      </dl>
    </div>
  );
}

export function ResearchPersonView({ content }: ProposalViewProps) {
  if (!isRecord(content)) return <ContentView value={content} />;
  return (
    <dl className="min-w-0 space-y-3">
      <Item label="First name">
        <Value value={content.first_name} />
      </Item>
      <Item label="Last name">
        <Value value={content.last_name} />
      </Item>
      <Item label="Job title">
        <Value value={content.job_title} />
      </Item>
      <Item label="Department">
        <Value value={content.department} />
      </Item>
      <Item label="Start date">
        <Value value={content.start_date} format={dayText} />
      </Item>
      <Item label="Note">
        <Value value={content.note} />
      </Item>
      <Others content={content} known={["first_name", "last_name", "job_title", "department", "start_date", "note"]} />
    </dl>
  );
}

export function ResearchSignalView({ content }: ProposalViewProps) {
  if (!isRecord(content)) return <ContentView value={content} />;
  return (
    <dl className="min-w-0 space-y-3">
      <Item label="Kind of signal">
        <Value value={content.signal_type} format={(s) => SIGNAL_TYPE_LABEL[s] ?? s} />
      </Item>
      <Item label="What was found">
        <Value value={content.value} />
      </Item>
      <Item label="Date it happened">
        <Value value={content.occurred_on} format={dayText} />
      </Item>
      <Others content={content} known={["signal_type", "value", "occurred_on"]} />
    </dl>
  );
}

export function ResearchPepView({ content }: ProposalViewProps) {
  return (
    <div className="min-w-0 space-y-3">
      <div className="flex items-start gap-2 rounded-md bg-caution-tint px-3 py-2 text-sm text-caution">
        <AlertTriangle size={16} className="mt-0.5 shrink-0" />
        <p className="min-w-0">
          <strong className="font-semibold">Possible match only.</strong> It is not confirmed that this is the same person, or that they hold or held this position. A person must check the sources and decide.
        </p>
      </div>
      {isRecord(content) ? (
        <dl className="min-w-0 space-y-3">
          <Item label="Person name">
            <Value value={content.person_name} />
          </Item>
          <Item label="Public position">
            <Value value={content.position} />
          </Item>
          <Item label="Organisation">
            <Value value={content.organisation} />
          </Item>
          <Item label="Country or area">
            <Value value={content.jurisdiction} />
          </Item>
          <Item label="Why this may be the same person">
            <Value value={content.match_basis} />
          </Item>
          <Others content={content} known={["person_name", "position", "organisation", "jurisdiction", "match_basis"]} />
        </dl>
      ) : (
        <ContentView value={content} />
      )}
    </div>
  );
}
