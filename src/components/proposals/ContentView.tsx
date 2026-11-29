// Generic read-only view of proposal content. Everything is rendered as plain text.

import { fieldLabel } from "./labels";
import { isRecord } from "./contentEdit";

const MAX_DEPTH = 5;

function Muted({ children }: { children: string }) {
  return <span className="text-sm text-text-muted">{children}</span>;
}

export function ContentView({ value, depth = 0 }: { value: unknown; depth?: number }) {
  if (value === null || value === undefined) return <Muted>Not given</Muted>;
  if (typeof value === "string") {
    return value === "" ? <Muted>(empty)</Muted> : <p className="whitespace-pre-wrap text-base text-text-primary [overflow-wrap:anywhere]">{value}</p>;
  }
  if (typeof value === "number") return <p className="text-base text-text-primary [overflow-wrap:anywhere]">{String(value)}</p>;
  if (typeof value === "boolean") return <p className="text-base text-text-primary">{value ? "Yes" : "No"}</p>;
  if (depth >= MAX_DEPTH) {
    return <pre className="max-w-full overflow-x-auto rounded-sm bg-field p-3 font-mono text-xs text-text-primary">{JSON.stringify(value, null, 2)}</pre>;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return <Muted>None</Muted>;
    return (
      <ol className="min-w-0 space-y-2">
        {value.map((item, i) => (
          <li key={i} className="min-w-0 rounded-md border border-line p-3">
            <ContentView value={item} depth={depth + 1} />
          </li>
        ))}
      </ol>
    );
  }
  if (!isRecord(value) || Object.keys(value).length === 0) return <Muted>None</Muted>;
  return (
    <dl className="min-w-0 space-y-3">
      {Object.entries(value).map(([key, item]) => (
        <div key={key} className="min-w-0 space-y-1">
          <dt className="text-xs font-semibold text-text-muted [overflow-wrap:anywhere]">{fieldLabel(key)}</dt>
          <dd className="min-w-0">
            <ContentView value={item} depth={depth + 1} />
          </dd>
        </div>
      ))}
    </dl>
  );
}
