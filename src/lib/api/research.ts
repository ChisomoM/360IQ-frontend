import { fetchData } from "./crud";
import type { ResearchOverview, ResearchRun, ResearchRunLog } from "@/types/research";

export async function getResearchOverview(companyId: string): Promise<ResearchOverview> {
  const r = (await fetchData("RESEARCH_COMPANY", "GET", { id: encodeURIComponent(companyId) })) as ResearchOverview;
  // an empty list may arrive as null
  return { ...r, runs: r?.runs ?? [] };
}

export async function startResearch(companyId: string, body: { reason: string; focus: string }): Promise<ResearchRun> {
  return await fetchData("RESEARCH_COMPANY_RUNS", "POST", { id: encodeURIComponent(companyId) }, body);
}

export async function getResearchRun(runId: string): Promise<ResearchRunLog> {
  const r = (await fetchData("RESEARCH_RUN", "GET", { id: encodeURIComponent(runId) })) as ResearchRunLog;
  return { run: r.run, steps: (r.steps ?? []).map((s) => ({ ...s, sources: s.sources ?? [] })) };
}

export async function cancelResearchRun(runId: string): Promise<ResearchRun> {
  return await fetchData("RESEARCH_RUN_CANCEL", "POST", { id: encodeURIComponent(runId) }, {});
}
