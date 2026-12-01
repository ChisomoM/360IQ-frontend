import { useEffect, useState } from "react";
import { toast } from "sonner";
import { FileUp, Loader2, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EntityPicker } from "@/components/profiles/EntityPicker";
import { Field, FormError } from "@/components/profiles/formParts";
import { createContract, notifyContractsChanged, uploadContractDocument } from "@/lib/api/contracts";
import { listCompanyDocuments } from "@/lib/api/profiles";
import { DealPicker, type PickedDeal } from "@/components/deals/DealPicker";
import type { LinkedDocument } from "@/types/profile";
import type { Ref } from "@/types/contract";

const ACCEPT = ".pdf,.docx,.txt,image/jpeg,image/png";
const MAX_BYTES = 25 * 1024 * 1024;
const MAX_SCAN_BYTES = 15 * 1024 * 1024;

/**
 * Adds a contract: the file goes through the existing document upload, then the
 * contract layer links it to a company, its signers and a deal. If the second
 * step fails the document is kept, and only that step is tried again.
 * A document already linked to the company can be used instead of a new file.
 * `deal` fixes the deal (the "Add contract" step after a deal is won).
 */
export function AddContractDialog({
  open,
  onOpenChange,
  company: fixedCompany,
  deal: fixedDeal,
  onDone,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  company?: Ref;
  deal?: PickedDeal;
  onDone: (contractId: string) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState<Ref | null>(fixedCompany ?? null);
  const [signers, setSigners] = useState<Ref[]>([]);
  const [deal, setDeal] = useState<PickedDeal | null>(fixedDeal ?? null);
  const [source, setSource] = useState<"upload" | "existing">("upload");
  const [companyDocs, setCompanyDocs] = useState<LinkedDocument[] | null>(null);
  const [existingDoc, setExistingDoc] = useState<LinkedDocument | null>(null);
  const [visibility, setVisibility] = useState<"restricted" | "public">("restricted");
  const [docId, setDocId] = useState<string | null>(null);
  const [busy, setBusy] = useState<"" | "upload" | "link">("");
  const [error, setError] = useState("");

  // reset when the dialog opens, unless a file was already uploaded and its contract not yet made:
  // then the form is kept so finishing does not upload the file a second time
  const fixedId = fixedCompany?.id;
  useEffect(() => {
    if (!open) return;
    setError("");
    if (docId) return;
    setFile(null);
    setTitle("");
    setCompany(fixedCompany ?? null);
    setSigners([]);
    setDeal(fixedDeal ?? null);
    setSource("upload");
    setExistingDoc(null);
    setVisibility("restricted");
  }, [open, fixedId, fixedDeal?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // the company's own documents, to use one of them instead of uploading
  const companyId = company?.id ?? null;
  useEffect(() => {
    let alive = true;
    setCompanyDocs(null);
    setExistingDoc(null);
    if (!open || !companyId) return;
    listCompanyDocuments(companyId)
      .then((d) => alive && setCompanyDocs(d))
      .catch(() => alive && setCompanyDocs([]));
    return () => {
      alive = false;
    };
  }, [open, companyId]);

  const pickFile = (f: File | null) => {
    setError("");
    if (f && f.size > MAX_BYTES) {
      setError("The file is larger than 25 MB.");
      return;
    }
    if (f && f.type.startsWith("image/") && f.size > MAX_SCAN_BYTES) {
      setError("A photo or scan can be at most 15 MB.");
      return;
    }
    setFile(f);
    setDocId(null);
    if (f && !title.trim()) setTitle(f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "));
  };

  const save = async () => {
    const usingExisting = source === "existing";
    if ((!usingExisting && !file) || (usingExisting && !existingDoc) || !company || !title.trim()) return;
    setError("");
    let id = usingExisting ? existingDoc!.id : docId;
    try {
      if (!id) {
        setBusy("upload");
        id = await uploadContractDocument(file!, title.trim(), visibility);
        setDocId(id);
      }
      setBusy("link");
      const c = await createContract({
        document_id: id,
        account_id: company.id,
        signer_ids: signers.map((s) => s.id),
        deal_ref: deal?.id,
        title: title.trim(),
      });
      setDocId(null);
      toast.success("Contract added. ContractIQ is reading it now.");
      notifyContractsChanged();
      onOpenChange(false);
      onDone(c.id);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Could not add the contract.";
      setError(id ? `${msg} The file is saved in Documents; try again to finish.` : msg);
    } finally {
      setBusy("");
    }
  };

  const can = Boolean((source === "existing" ? existingDoc : file) && company && title.trim()) && !busy;

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="max-h-[92vh] w-[calc(100%-1rem)] max-w-lg overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>Add a contract</DialogTitle>
          <DialogDescription>
            The file is stored as a document with its usual history and access. ContractIQ then reads its key terms for you to check.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {companyDocs && companyDocs.length > 0 && (
            <div className="inline-flex rounded-md border border-line p-0.5" role="group" aria-label="Where the contract file comes from">
              <Button type="button" size="sm" variant={source === "upload" ? "soft" : "ghost"} aria-pressed={source === "upload"} onClick={() => setSource("upload")}>
                Upload a file
              </Button>
              <Button type="button" size="sm" variant={source === "existing" ? "soft" : "ghost"} aria-pressed={source === "existing"} onClick={() => setSource("existing")}>
                Use a company document
              </Button>
            </div>
          )}
          {source === "existing" ? (
            <Field label="Company document" htmlFor="ac-doc" hint="A document already linked to this company. It keeps its own access rules.">
              <Select
                value={existingDoc?.id ?? ""}
                onValueChange={(v) => {
                  const d = companyDocs?.find((x) => x.id === v) ?? null;
                  setExistingDoc(d);
                  if (d && !title.trim()) setTitle(d.title);
                }}
              >
                <SelectTrigger id="ac-doc">
                  <SelectValue placeholder="Choose a document" />
                </SelectTrigger>
                <SelectContent>
                  {(companyDocs ?? []).map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.title || d.file_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          ) : (
          <Field label="Contract file" htmlFor="ac-file" hint="PDF, Word or a photo of each page. Scanned PDFs are read too, up to 15 MB.">
            {file ? (
              <div className="flex items-center justify-between gap-2 rounded-md border border-line p-3 text-sm">
                <span className="min-w-0 break-all font-semibold">{file.name}</span>
                <Button type="button" variant="ghost" size="sm" onClick={() => pickFile(null)} disabled={!!busy}>
                  Change
                </Button>
              </div>
            ) : (
              <Button asChild variant="secondary" className="w-full">
                <label className="cursor-pointer focus-within:ring-2 focus-within:ring-focus">
                  <FileUp /> Choose the file
                  <input id="ac-file" type="file" accept={ACCEPT} className="sr-only" onChange={(e) => pickFile(e.target.files?.[0] ?? null)} />
                </label>
              </Button>
            )}
          </Field>
          )}

          <Field label="Title" htmlFor="ac-title">
            <Input id="ac-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} placeholder="Services agreement 2026" />
          </Field>

          <Field label="Company" htmlFor="ac-company">
            {company ? (
              <div className="flex items-center justify-between gap-2 rounded-md border border-line p-3 text-sm">
                <span className="min-w-0 break-words font-semibold">{company.name}</span>
                {!fixedCompany && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => (setCompany(null), setDeal(null))}>
                    Change
                  </Button>
                )}
              </div>
            ) : (
              <EntityPicker kind="company" onPick={(c) => setCompany({ id: c.id, name: c.name })} placeholder="Search for the company" />
            )}
          </Field>

          <Field label="Signed by (optional)" htmlFor="ac-signers">
            <div className="space-y-2">
              {signers.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                  {signers.map((s) => (
                    <li key={s.id} className="inline-flex items-center gap-1 rounded-pill bg-surface-2 py-1 pl-3 pr-1 text-sm">
                      {s.name}
                      <button
                        type="button"
                        className="grid h-6 w-6 place-items-center rounded-pill hover:bg-surface-1"
                        aria-label={`Remove ${s.name}`}
                        onClick={() => setSigners((x) => x.filter((y) => y.id !== s.id))}
                      >
                        <X size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <EntityPicker
                kind="person"
                placeholder="Search for a person who signed it"
                onPick={(p) => setSigners((x) => (x.some((y) => y.id === p.id) ? x : [...x, { id: p.id, name: p.name }]))}
              />
            </div>
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Deal (optional)" htmlFor="ac-deal">
              {fixedDeal ? (
                <div className="rounded-md border border-line px-3 py-2 text-sm">
                  <span className="font-mono">{fixedDeal.reference}</span> {fixedDeal.title}
                </div>
              ) : (
                <DealPicker id="ac-deal" companyId={company?.id ?? null} value={deal} onChange={setDeal} />
              )}
            </Field>
            {source === "upload" && (
            <Field label="Who can open it" htmlFor="ac-vis">
              <Select value={visibility} onValueChange={(v) => setVisibility(v as "restricted" | "public")}>
                <SelectTrigger id="ac-vis">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="restricted">You and document admins</SelectItem>
                  <SelectItem value="public">Everyone in your company</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            )}
          </div>
          {error && <FormError>{error}</FormError>}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={!!busy}>
            Cancel
          </Button>
          <Button onClick={save} disabled={!can}>
            {busy && <Loader2 className="animate-spin" />}
            {busy === "upload" ? "Uploading…" : busy === "link" ? "Saving…" : docId ? "Try again" : "Add contract"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
