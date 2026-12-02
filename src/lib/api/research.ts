import { fetchData } from "./crud";
import type { ResearchOverview, ResearchReport, ResearchRunLog, ResearchSettings } from "@/types/research";

// an empty list may arrive as null
function readReport(r: ResearchReport): ResearchReport {
  return {
    ...r,
    sections: (r.sections ?? []).map((s) => ({
      ...s,
      searched: s.searched ?? [],
      findings: (s.findings ?? []).map((f) => ({ ...f, sources: f.sources ?? [] })),
      brief: s.brief ? { ...s.brief, next_steps: s.brief.next_steps ?? [] } : null,
    })),
  };
}

export async function getResearchOverview(companyId: string): Promise<ResearchOverview> {
  const r = (await fetchData("RESEARCH_COMPANY", "GET", { id: encodeURIComponent(companyId) })) as ResearchOverview;
  return { ...r, report: r.report ? readReport(r.report) : null, history: r.history ?? [] };
}

export async function startResearch(companyId: string, body: { reason: string; focus: string }): Promise<ResearchReport> {
  return readReport(await fetchData("RESEARCH_COMPANY_RUNS", "POST", { id: encodeURIComponent(companyId) }, body));
}

export async function getResearchReport(reportId: string): Promise<ResearchReport> {
  return readReport(await fetchData("RESEARCH_REPORT", "GET", { id: encodeURIComponent(reportId) }));
}

export async function cancelResearchReport(reportId: string): Promise<ResearchReport> {
  return readReport(await fetchData("RESEARCH_REPORT_CANCEL", "POST", { id: encodeURIComponent(reportId) }, {}));
}

/** The steps behind one section of a report. */
export async function getResearchRun(runId: string): Promise<ResearchRunLog> {
  const r = (await fetchData("RESEARCH_RUN", "GET", { id: encodeURIComponent(runId) })) as ResearchRunLog;
  return { run: r.run, steps: (r.steps ?? []).map((s) => ({ ...s, sources: s.sources ?? [] })) };
}

export async function getResearchSettings(): Promise<ResearchSettings> {
  return await fetchData("RESEARCH_SETTINGS", "GET");
}

export async function saveResearchSettings(about: string): Promise<ResearchSettings> {
  return await fetchData("RESEARCH_SETTINGS", "PUT", {}, { about });
}
