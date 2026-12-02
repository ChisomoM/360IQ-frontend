import { useState, type FormEvent } from "react";
import { AlertTriangle, Loader2, Lock, Search } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ErrorBanner } from "@/components/captures/parts";
import { SectionCard } from "@/components/shared/SectionCard";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Progress } from "@/components/ui/progress";
import { startResearch } from "@/lib/api/research";
import { errorText } from "@/lib/api/proposals";
import type { ResearchOverview, ResearchReport, ResearchSpend } from "@/types/research";
import { usd } from "./parts";

/** The longest reason or focus the server accepts. */
const MAX_TEXT = 500;

function Spend({ spend }: { spend: ResearchSpend }) {
  const { spent_micro_usd: spent, cap_micro_usd: cap, period_days: days } = spend;
  const percent = cap > 0 ? Math.min(100, Math.max(0, (spent / cap) * 100)) : 0;
  const reached = cap > 0 && spent >= cap;
  const text = `${usd(spent)} of ${usd(cap)}`;
  return (
    <div className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-text-secondary">
          Spent on this company in the last {days} days: <span className="font-mono font-semibold text-text-primary">{text}</span>
        </p>
        {reached && <StatusBadge tone="caution" label="Limit reached" />}
      </div>
      <Progress value={percent} aria-label="Research spend against the limit" aria-valuetext={text} />
    </div>
  );
}

/** Whether research can be started for this company, the form to start it, and the spend limit. */
export function StartResearchCard({ companyId, overview, onStarted, onRefused }: {
  companyId: string;
  overview: ResearchOverview;
  onStarted: (report: ResearchReport) => void;
  /** the server said no: what can be done may have changed */
  onRefused: () => void;
}) {
  const [reason, setReason] = useState("");
  const [focus, setFocus] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const blocked = !overview.can_start;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (blocked || busy || !reason.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const report = await startResearch(companyId, { reason: reason.trim(), focus: focus.trim() });
      setReason("");
      setFocus("");
      onStarted(report);
    } catch (err) {
      setError(errorText(err, "Could not start research."));
      onRefused();
    } finally {
      setBusy(false);
    }
  };

  return (
    <SectionCard title="Research this company">
      <div className="min-w-0 space-y-4">
        {!overview.available ? (
          <div className="flex items-start gap-2 rounded-md bg-caution-tint px-4 py-3 text-sm text-caution" role="status">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" />
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <p className="font-semibold">Research unavailable</p>
              <p>{overview.unavailable_reason || "Research cannot be used right now."}</p>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void submit(e)} className="min-w-0 space-y-3">
            <p className="text-sm text-text-secondary">
              AI searches the web and reads documents linked to this company, then writes a report and suggests details, with their sources. Nothing on the company changes until a person approves it.
            </p>
            {blocked && (
              <p id="research-blocked" className="flex items-start gap-2 rounded-md bg-field px-3 py-2 text-sm text-text-secondary" role="status">
                <Lock size={16} className="mt-0.5 shrink-0" />
                <span className="min-w-0 [overflow-wrap:anywhere]">{overview.start_blocked_reason || "Research cannot be started right now."}</span>
              </p>
            )}
            <label className="block min-w-0 space-y-1">
              <span className="block text-xs font-semibold text-text-secondary">Reason (required)</span>
              <Textarea rows={2} required maxLength={MAX_TEXT} value={reason} disabled={blocked || busy} onChange={(e) => setReason(e.target.value)} placeholder="Why is this research needed?" />
            </label>
            <label className="block min-w-0 space-y-1">
              <span className="block text-xs font-semibold text-text-secondary">Focus (optional)</span>
              <Textarea rows={2} maxLength={MAX_TEXT} value={focus} disabled={blocked || busy} onChange={(e) => setFocus(e.target.value)} placeholder="Anything to look at in particular" />
            </label>
            {error && <ErrorBanner>{error}</ErrorBanner>}
            <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={blocked || busy || !reason.trim()} aria-describedby={blocked ? "research-blocked" : undefined}>
              {busy ? <Loader2 className="animate-spin" /> : <Search />} Start research
            </Button>
          </form>
        )}
        <div className="border-t border-line pt-4">
          <Spend spend={overview.spend} />
        </div>
      </div>
    </SectionCard>
  );
}
