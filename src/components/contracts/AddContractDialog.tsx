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
import type { Ref } from "@/types/contract";

const ACCEPT = ".pdf,.docx,.txt,image/jpeg,image/png";
const MAX_BYTES = 25 * 1024 * 1024;
const MAX_SCAN_BYTES = 15 * 1024 * 1024;

/**
 * Adds a contract: the file goes through the existing document upload, then the
 * contract layer links it to a company, its signers and a deal. If the second
 * step fails the document is kept, and only that step is tried again.
 */
export function AddContractDialog({
  open,
  onOpenChange,
  company: fixedCompany,
  onDone,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  company?: Ref;
  onDone: (contractId: string) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState<Ref | null>(fixedCompany ?? null);
  const [signers, setSigners] = useState<Ref[]>([]);
  const [dealId, setDealId] = useState("");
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
    setDealId("");
    setVisibility("restricted");
  }, [open, fixedId]); // eslint-disable-line react-hooks/exhaustive-deps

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
    if (!file || !company || !title.trim()) return;
    setError("");
    let id = docId;
    try {
      if (!id) {
        setBusy("upload");
        id = await uploadContractDocument(file, title.trim(), visibility);
        setDocId(id);
      }
      setBusy("link");
      const c = await createContract({
        document_id: id,
        account_id: company.id,
        signer_ids: signers.map((s) => s.id),
        deal_id: dealId.trim() || undefined,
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

  const can = Boolean(file && company && title.trim()) && !busy;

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

          <Field label="Title" htmlFor="ac-title">
            <Input id="ac-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} placeholder="Services agreement 2026" />
          </Field>

          <Field label="Company" htmlFor="ac-company">
            {company ? (
              <div className="flex items-center justify-between gap-2 rounded-md border border-line p-3 text-sm">
                <span className="min-w-0 break-words font-semibold">{company.name}</span>
                {!fixedCompany && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setCompany(null)}>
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
            <Field label="Deal ID (optional)" htmlFor="ac-deal">
              <Input id="ac-deal" value={dealId} onChange={(e) => setDealId(e.target.value)} maxLength={64} className="font-mono" placeholder="DEAL-1042" />
            </Field>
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
