// Generic editor for proposal content: a field view that keeps each value's type, and a
// JSON view for changes to the structure.

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { fieldLabel } from "./labels";
import { isRecord, pathKey, readEditor, toJsonText, type EditorHints, type EditorState, type FieldHint, type Overrides, type Path } from "./contentEdit";

const LONG_TEXT = 80;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

interface NodeProps {
  value: unknown;
  path: Path;
  label: string;
  overrides: Overrides;
  errors: Record<string, string>;
  disabled?: boolean;
  onSet: (key: string, v: string | boolean) => void;
  hints?: EditorHints;
  /** the top-level object as it stands, for hints that depend on another value */
  current: Record<string, unknown>;
}

/** Hints apply only to the values directly inside the content object. */
function hintFor(path: Path, hints: EditorHints | undefined, current: Record<string, unknown>): FieldHint | undefined {
  const key = path[0];
  return path.length === 1 && typeof key === "string" ? hints?.field?.(key, current) : undefined;
}

function ordered(entries: [string, unknown][], order: string[] | undefined): [string, unknown][] {
  if (!order) return entries;
  const rank = (k: string) => {
    const i = order.indexOf(k);
    return i < 0 ? order.length : i;
  };
  return [...entries].sort((a, b) => rank(a[0]) - rank(b[0]));
}

function Node({ value, path, label, ...rest }: NodeProps) {
  const { overrides, errors, disabled, onSet, hints, current } = rest;

  if (Array.isArray(value) || isRecord(value)) {
    const entries: [string | number, unknown, string][] = Array.isArray(value)
      ? value.map((x: unknown, i: number): [number, unknown, string] => [i, x, `${label || "Item"} ${i + 1}`])
      : ordered(Object.entries(value), path.length === 0 ? hints?.order : undefined).map(([k, x]): [string, unknown, string] => [
          k,
          x,
          hintFor([...path, k], hints, current)?.label ?? fieldLabel(k),
        ]);
    const body =
      entries.length === 0 ? (
        <p className="text-sm text-text-muted">Nothing inside. Use the JSON view to add something.</p>
      ) : (
        entries.map(([k, x, l]) => <Node key={k} {...rest} value={x} path={[...path, k]} label={l} />)
      );
    if (path.length === 0) return <div className="min-w-0 space-y-3">{body}</div>;
    return (
      <fieldset className="min-w-0 space-y-3 rounded-md border border-line p-3">
        <legend className="px-1 text-xs font-semibold text-text-secondary [overflow-wrap:anywhere]">{label}</legend>
        {body}
      </fieldset>
    );
  }

  const key = pathKey(path);
  const changed = Object.prototype.hasOwnProperty.call(overrides, key);
  const error = errors[key];
  const name = <span className="block text-xs font-semibold text-text-muted [overflow-wrap:anywhere]">{label || "Value"}</span>;

  if (value === null) {
    return (
      <div className="space-y-1">
        {name}
        <p className="text-sm text-text-muted">Not given. Use the JSON view to fill it in.</p>
      </div>
    );
  }

  if (typeof value === "boolean") {
    const checked = changed ? overrides[key] === true : value;
    return (
      <div className="space-y-1">
        {name}
        <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm text-text-primary">
          <Checkbox aria-label={label || "Value"} checked={checked} disabled={disabled} onCheckedChange={(v) => onSet(key, v === true)} />
          {checked ? "Yes" : "No"}
        </label>
      </div>
    );
  }

  const text = changed ? String(overrides[key]) : String(value);
  const hint = typeof value === "string" ? hintFor(path, hints, current) : undefined;

  if (hint?.options) {
    // a value outside the list stays visible, so it is never dropped without the reviewer seeing it
    const options = !text || hint.options.some((o) => o.value === text) ? hint.options : [...hint.options, { value: text, label: `${text} (not an allowed value)` }];
    return (
      <div className="min-w-0 space-y-1">
        {name}
        <Select value={text} disabled={disabled} onValueChange={(v) => v && onSet(key, v)}>
          <SelectTrigger aria-label={label || "Value"}>
            <SelectValue placeholder="Choose one" />
          </SelectTrigger>
          <SelectContent>
            {options.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    );
  }

  const long = typeof value === "string" && (hint?.multiline || value.length > LONG_TEXT || value.includes("\n"));
  // a date picker only when what the AI wrote can be shown in one
  const date = Boolean(hint?.date) && (value === "" || DATE.test(String(value)));
  return (
    <label className="block min-w-0 space-y-1">
      {name}
      {long ? (
        <Textarea rows={hint?.rows ?? 4} className="resize-y" value={text} disabled={disabled} onChange={(e) => onSet(key, e.target.value)} />
      ) : (
        <Input
          type={date ? "date" : undefined}
          value={text}
          disabled={disabled}
          inputMode={typeof value === "number" ? "decimal" : undefined}
          aria-invalid={error ? true : undefined}
          onChange={(e) => onSet(key, e.target.value)}
        />
      )}
      {error && <span className="block text-xs font-semibold text-risk">{error}</span>}
    </label>
  );
}

export function ContentEditor({
  state,
  onChange,
  disabled,
  hints,
}: {
  state: EditorState;
  onChange: (s: EditorState) => void;
  disabled?: boolean;
  hints?: EditorHints;
}) {
  const read = readEditor(state);
  const errors: Record<string, string> = read.ok ? {} : read.fieldErrors;
  const current = read.ok && isRecord(read.value) ? read.value : {};

  // switching views is only offered when the current text or values can be read
  const switchView = () => {
    if (!read.ok) return;
    if (state.mode === "fields") onChange({ mode: "json", text: toJsonText(read.value) });
    else onChange({ mode: "fields", base: read.value, overrides: {} });
  };
  const canShowFields = state.mode === "json" && read.ok && (Array.isArray(read.value) || isRecord(read.value));
  const showSwitch = state.mode === "fields" || canShowFields;

  return (
    <div className="min-w-0 space-y-3">
      {state.mode === "fields" ? (
        <Node
          value={state.base}
          path={[]}
          label=""
          overrides={state.overrides}
          errors={errors}
          disabled={disabled}
          hints={hints}
          current={current}
          onSet={(key, v) => onChange({ ...state, overrides: { ...state.overrides, [key]: v } })}
        />
      ) : (
        <div className="space-y-1">
          <Textarea
            aria-label="Content as JSON"
            aria-invalid={read.ok ? undefined : true}
            rows={14}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            className="font-mono"
            value={state.text}
            disabled={disabled}
            onChange={(e) => onChange({ mode: "json", text: e.target.value })}
          />
          {!read.ok && <p className="text-xs font-semibold text-risk [overflow-wrap:anywhere]">{read.error}</p>}
        </div>
      )}
      {showSwitch && (
        <Button type="button" variant="ghost" size="sm" className="h-10 sm:h-8" onClick={switchView} disabled={disabled || !read.ok}>
          {state.mode === "fields" ? "Edit as JSON" : "Edit as fields"}
        </Button>
      )}
    </div>
  );
}
