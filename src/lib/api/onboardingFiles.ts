import { fetchFileBuffer } from "./crud";

/**
 * Downloads an onboarding document with the session token of the right area (ControlHub reviewer or
 * company admin). A plain link cannot send the token, so it always answered 401. The file is saved as a
 * download, never rendered in the page, so a hostile upload cannot run in the app's origin.
 */
export async function downloadOnboardingDocument(area: "controlhub" | "company", tenantId: string, objectPath: string): Promise<void> {
  const key = area === "controlhub" ? "CH_ONBOARDING_DOWNLOAD" : "ONBOARDING_DOWNLOAD";
  const { buffer } = await fetchFileBuffer(key, {}, { tenantId }, { bucket: tenantId, object: objectPath });
  const url = URL.createObjectURL(new Blob([buffer], { type: "application/octet-stream" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = objectPath.split("/").pop() || "document";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
