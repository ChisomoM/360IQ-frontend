// Plain helpers for the review inbox: labels, saved content and safe links.

import { labelOf } from "@/components/profiles/ui";
import type { Proposal } from "@/types/proposal";

/** "full_name" or "fullName" -> "Full name" */
export function fieldLabel(key: string): string {
  return labelOf(key.replace(/([a-z0-9])([A-Z])/g, "$1 $2")) || "(no name)";
}

const TYPE_LABEL: ReadonlyMap<string, string> = new Map([
  ["research.field", "Company detail"],
  ["research.note", "Company notes"],
  ["research.person", "Person at this company"],
  ["research.contact", "Contact details"],
  ["research.signal", "Company signal"],
  ["research.pep", "Possible politically exposed person"],
]);

/** A known type in plain words, otherwise "research.person_role" -> "Research: Person role". */
export function typeLabel(type: string): string {
  const known = TYPE_LABEL.get(type);
  if (known) return known;
  const parts = type.split(".").filter(Boolean).map(fieldLabel);
  return parts.length ? parts.join(": ") : "Suggestion";
}

const SUBJECT_LABEL: Record<string, string> = {
  ACCOUNT: "Account",
  CONTACT: "Contact",
  DOCUMENT: "Document",
};

export function subjectLabel(kind: string): string {
  return SUBJECT_LABEL[kind] ?? labelOf(kind);
}

/** Who or what the suggestion is about: the name when the server sends it, else the kind. */
export function aboutLabel(p: Proposal): string {
  return p.subject_name || subjectLabel(p.subject_kind);
}

export function hasEdit(p: Proposal): boolean {
  return p.edited !== undefined && p.edited !== null;
}

/** What an approval applies: the saved edit when there is one, else the AI's content. */
export function finalContent(p: Proposal): unknown {
  return hasEdit(p) ? p.edited : p.content;
}

/**
 * A web address that is safe to put in a link: absolute http or https, with no user name
 * or password hidden in it. Anything else returns null and is shown as text only.
 */
export function safeHttpUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (u.username || u.password) return null;
    return u.href;
  } catch {
    return null;
  }
}
