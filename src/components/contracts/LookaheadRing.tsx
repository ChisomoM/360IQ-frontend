import { dayDate, fmtDay, daysUntil } from "@/lib/contracts";
import { cn } from "@/lib/utils";

/**
 * The contract term as a ring: it starts at 12 o'clock on the start date and
 * fills clockwise to today. The notice deadline is a tick on the ring. Dates are
 * always written next to it; the ring never animates.
 */
export function LookaheadRing({
  start,
  end,
  notice,
  size = 168,
  compact = false,
  tone = "signal",
  className,
}: {
  start: string | null;
  end: string | null;
  notice: string | null;
  size?: number;
  compact?: boolean;
  tone?: "signal" | "risk" | "caution" | "positive" | "neutral";
  className?: string;
}) {
  const s = dayDate(start);
  const e = dayDate(end);
  const n = dayDate(notice);
  const stroke = compact ? Math.max(4, size / 9) : Math.max(8, size / 14);
  const r = (size - stroke) / 2;
  const c = size / 2;
  const circ = 2 * Math.PI * r;
  const today = new Date();
  const known = s && e && e.getTime() > s.getTime();
  const span = known ? e!.getTime() - s!.getTime() : 1;
  const frac = (d: Date) => Math.min(1, Math.max(0, (d.getTime() - s!.getTime()) / span));
  const elapsed = known ? frac(today) : 0;
  const noticeFrac = known && n ? frac(n) : null;
  const toneVar = {
    signal: "var(--signal)",
    risk: "var(--risk)",
    caution: "var(--caution)",
    positive: "var(--positive)",
    neutral: "currentColor",
  }[tone];

  // a point on the ring, 0 = 12 o'clock, clockwise
  const at = (f: number, rad = r) => {
    const a = f * 2 * Math.PI - Math.PI / 2;
    return [c + rad * Math.cos(a), c + rad * Math.sin(a)];
  };

  // the centre counts down to the notice deadline while it is ahead, then to the end date
  const noticeLeft = daysUntil(notice);
  const toNotice = noticeLeft !== null && noticeLeft >= 0;
  const left = toNotice ? noticeLeft : daysUntil(end);
  const label = known
    ? `Contract term from ${fmtDay(start)} to ${fmtDay(end)}. ${Math.round(elapsed * 100)}% has passed.${n ? ` Notice deadline ${fmtDay(notice)}.` : ""}`
    : "Contract term: dates not known yet.";

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={label}
      className={cn("shrink-0 text-text-muted", className)}
    >
      <circle cx={c} cy={c} r={r} fill="none" stroke="currentColor" strokeOpacity={0.18} strokeWidth={stroke} strokeDasharray={known ? undefined : `${stroke / 2} ${stroke}`} />
      {known && elapsed > 0 && (
        <circle
          cx={c}
          cy={c}
          r={r}
          fill="none"
          stroke={toneVar}
          strokeWidth={stroke}
          strokeLinecap={elapsed >= 1 ? "butt" : "round"}
          strokeDasharray={`${elapsed * circ} ${circ}`}
          transform={`rotate(-90 ${c} ${c})`}
        />
      )}
      {noticeFrac !== null && (() => {
        const [x1, y1] = at(noticeFrac, r - stroke * 0.9);
        const [x2, y2] = at(noticeFrac, r + stroke * 0.9);
        return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--caution)" strokeWidth={compact ? 2 : 3} strokeLinecap="round" />;
      })()}
      {!compact && (
        <>
          <text x={c} y={c - 4} textAnchor="middle" className="fill-text-primary font-mono" style={{ fontSize: size / 6, fontWeight: 700 }}>
            {known && left !== null ? (left >= 0 ? left : 0) : "–"}
          </text>
          <text x={c} y={c + size / 9} textAnchor="middle" className="fill-text-secondary" style={{ fontSize: size / 14 }}>
            {known ? (toNotice ? "days to notice" : left !== null && left >= 0 ? "days to the end" : "days left") : "dates needed"}
          </text>
        </>
      )}
    </svg>
  );
}
