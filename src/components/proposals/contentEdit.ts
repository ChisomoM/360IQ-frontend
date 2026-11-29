// Editing proposal content without breaking its JSON. The field view changes only single
// values and keeps their type; the JSON view allows any change and is checked before use.

export type Path = (string | number)[];

/** Values the reviewer typed, keyed by pathKey. Numbers stay as text until they are read. */
export type Overrides = Record<string, string | boolean>;

export type EditorState =
  | { mode: "fields"; base: unknown; overrides: Overrides }
  | { mode: "json"; text: string };

export type EditorRead =
  | { ok: true; value: unknown }
  | { ok: false; error: string; fieldErrors: Record<string, string> };

/** How a proposal type wants one of its top-level values edited. */
export interface FieldHint {
  label?: string;
  /** a fixed list of allowed values, shown as a select */
  options?: { value: string; label: string }[];
  multiline?: boolean;
  /** height of the multi-line box */
  rows?: number;
  /** a YYYY-MM-DD date, or empty */
  date?: boolean;
}

export interface EditorHints {
  /** top-level keys in the order a person reads them; other keys follow */
  order?: string[];
  /** `current` holds the values as they stand, so one field can depend on another */
  field?: (key: string, current: Record<string, unknown>) => FieldHint | undefined;
}

export const pathKey = (path: Path): string => JSON.stringify(path);

export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Same JSON value, whatever the order of object keys. */
export function sameJson(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => sameJson(x, b[i]));
  if (isRecord(a) && isRecord(b)) {
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((k) => Object.prototype.hasOwnProperty.call(b, k) && sameJson(a[k], b[k]));
  }
  return false;
}

const NUMBER = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/;

function readNumber(text: string): { value: number } | { error: string } {
  const t = text.trim();
  const n = Number(t);
  if (!NUMBER.test(t) || !Number.isFinite(n)) return { error: "Enter a number, for example 12 or 4.5." };
  if (!/[.eE]/.test(t) && !Number.isSafeInteger(n)) return { error: "This number is too large to edit here." };
  return { value: n };
}

function applyOverrides(base: unknown, overrides: Overrides, path: Path, errors: Record<string, string>): unknown {
  if (Array.isArray(base)) return base.map((x, i) => applyOverrides(x, overrides, [...path, i], errors));
  if (isRecord(base)) {
    // fromEntries defines own properties, so a key such as "__proto__" stays plain data
    return Object.fromEntries(Object.entries(base).map(([k, x]) => [k, applyOverrides(x, overrides, [...path, k], errors)]));
  }
  const key = pathKey(path);
  if (!Object.prototype.hasOwnProperty.call(overrides, key)) return base;
  const typed = overrides[key];
  if (typeof base === "number" && typeof typed === "string") {
    const r = readNumber(typed);
    if ("error" in r) {
      errors[key] = r.error;
      return base;
    }
    return r.value;
  }
  return typed;
}

export function readEditor(state: EditorState): EditorRead {
  if (state.mode === "json") {
    let value: unknown;
    try {
      value = JSON.parse(state.text);
    } catch (e) {
      return { ok: false, error: `This is not valid JSON. ${e instanceof Error ? e.message : ""}`.trim(), fieldErrors: {} };
    }
    if (value === null) return { ok: false, error: "The content cannot be empty.", fieldErrors: {} };
    return { ok: true, value };
  }
  const fieldErrors: Record<string, string> = {};
  const value = applyOverrides(state.base, state.overrides, [], fieldErrors);
  if (Object.keys(fieldErrors).length > 0) return { ok: false, error: "Fix the highlighted values first.", fieldErrors };
  if (value === null) return { ok: false, error: "The content cannot be empty.", fieldErrors };
  return { ok: true, value };
}

export const toJsonText = (value: unknown): string => JSON.stringify(value ?? null, null, 2);

/** Objects and lists open in the field view; anything else is easier to change as JSON. */
export function startEditor(value: unknown): EditorState {
  if (isRecord(value) || Array.isArray(value)) return { mode: "fields", base: value, overrides: {} };
  return { mode: "json", text: toJsonText(value) };
}
