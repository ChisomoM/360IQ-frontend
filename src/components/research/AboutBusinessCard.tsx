// "About your business": one text for the whole organisation that research reads.

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ChevronDown, Loader2, Save } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ErrorBanner } from "@/components/captures/parts";
import { SectionBody } from "@/components/shared/SectionBody";
import { errorText } from "@/lib/api/proposals";
import { getResearchSettings, saveResearchSettings } from "@/lib/api/research";
import type { ResearchSettings } from "@/types/research";

/** The longest text the server accepts. */
const MAX_ABOUT = 2000;

export function AboutBusinessCard() {
  const [settings, setSettings] = useState<ResearchSettings | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // only the newest request may change the card, and nothing changes once it is closed
  const latest = useRef(0);

  const load = useCallback(async () => {
    const mine = ++latest.current;
    setError(null);
    try {
      const next = await getResearchSettings();
      if (mine !== latest.current) return;
      setSettings(next);
      setDraft(next.about);
    } catch (e) {
      if (mine !== latest.current) return;
      setError(errorText(e, "Could not load this text."));
    }
  }, []);

  useEffect(() => {
    void load();
    return () => {
      latest.current++;
    };
  }, [load]);

  const changed = settings !== null && draft.trim() !== settings.about;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!changed || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const next = await saveResearchSettings(draft.trim());
      setSettings(next);
      setDraft(next.about);
      toast.success("Saved.");
    } catch (err) {
      setSaveError(errorText(err, "Could not save this text."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="min-w-0 rounded-lg border border-line bg-surface-1 shadow-card">
      <details className="group">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-2 px-6 py-3">
          <h2 className="text-base font-semibold text-text-primary">About your business</h2>
          <ChevronDown size={16} className="shrink-0 transition-transform group-open:rotate-180" />
        </summary>
        <div className="min-w-0 border-t border-line">
          <SectionBody loading={!settings && !error} error={!settings ? (error ?? undefined) : undefined} onRetry={() => void load()}>
            {settings && (
              <div className="min-w-0 space-y-3 px-6 py-4">
                <p id="about-business-help" className="text-sm text-text-secondary">
                  Research uses this to say what findings mean for your organisation.
                </p>
                {settings.can_edit ? (
                  <form onSubmit={(e) => void save(e)} className="min-w-0 space-y-3">
                    <Textarea
                      aria-label="About your business"
                      aria-describedby="about-business-help"
                      rows={6}
                      className="resize-y"
                      maxLength={MAX_ABOUT}
                      value={draft}
                      disabled={saving}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder="What your organisation does, what it offers and who it serves"
                    />
                    <p className="text-right font-mono text-xs text-text-muted">
                      {draft.length} / {MAX_ABOUT}
                    </p>
                    {saveError && <ErrorBanner>{saveError}</ErrorBanner>}
                    <Button type="submit" className="w-full sm:w-auto" disabled={!changed || saving}>
                      {saving ? <Loader2 className="animate-spin" /> : <Save />} Save
                    </Button>
                  </form>
                ) : (
                  <>
                    {settings.about ? (
                      <p className="whitespace-pre-wrap text-sm text-text-primary [overflow-wrap:anywhere]">{settings.about}</p>
                    ) : (
                      <p className="text-sm text-text-muted">Nothing has been written yet.</p>
                    )}
                    <p className="text-xs text-text-muted">An administrator can change this.</p>
                  </>
                )}
              </div>
            )}
          </SectionBody>
        </div>
      </details>
    </section>
  );
}
