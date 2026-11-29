// Generic editor for proposal content: a field view that keeps each value's type, and a
// JSON view for changes to the structure.

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { fieldLabel } from "./labels";
import { isRecord, pathKey, readEditor, toJsonText, type EditorState, type Overrides, type Path } from "./contentEdit";

const LONG_TEXT = 80;

interface NodeProps {
  value: unknown;
  path: Path;
  label: string;
  overrides: Overrides;
  errors: Record<string, string>;
  disabled?: boolean;
  onSet: (key: string, v: string | boolean) => void;
}

function Node({ value, path, label, ...rest }: NodeProps) {
  const { overrides, errors, disabled, onSet } = rest;

  if (Array.isArray(value) || isRecord(value)) {
    const entries: [string | number, unknown, string][] = Array.isArray(value)
      ? value.map((x: unknown, i: number): [number, unknown, string] => [i, x, `${label || "Item"} ${i + 1}`])
      : Object.entries(value).map(([k, x]): [string, unknown, string] => [k, x, fieldLabel(k)]);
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
  const long = typeof value === "string" && (value.length > LONG_TEXT || value.includes("\n"));
  return (
    <label className="block min-w-0 space-y-1">
      {name}
      {long ? (
        <Textarea rows={4} value={text} disabled={disabled} onChange={(e) => onSet(key, e.target.value)} />
      ) : (
        <Input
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

export function ContentEditor({ state, onChange, disabled }: { state: EditorState; onChange: (s: EditorState) => void; disabled?: boolean }) {
  const read = readEditor(state);
  const errors: Record<string, string> = read.ok ? {} : read.fieldErrors;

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
