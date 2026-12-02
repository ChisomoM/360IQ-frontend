import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle, ScrollText } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AddContractDialog } from "@/components/contracts/AddContractDialog";
import type { Deal } from "@/types/deal";

/**
 * After a move to Won: "Add contract" opens the ContractIQ create screen with the
 * company and the deal already chosen. The user picks one of the company's
 * documents or uploads the file.
 */
export function WonContractPrompt({ deal, onClose, canAdd }: { deal: Deal | null; onClose: () => void; canAdd: boolean }) {
  const [adding, setAdding] = useState(false);
  const navigate = useNavigate();
  if (!deal) return null;
  return (
    <>
      <Dialog open={!adding} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="w-[calc(100%-1rem)] max-w-md p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle className="text-positive" /> {deal.reference} is won
            </DialogTitle>
            <DialogDescription>
              {canAdd
                ? `Add the contract with ${deal.company.name} now, so its terms, key dates and renewal reminders are tracked against this deal.`
                : "Someone with ContractIQ access can add the contract and link it to this deal."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="secondary" onClick={onClose}>
              Later
            </Button>
            {canAdd && (
              <Button onClick={() => setAdding(true)}>
                <ScrollText /> Add contract
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AddContractDialog
        open={adding}
        onOpenChange={(o) => {
          setAdding(o);
          if (!o) onClose();
        }}
        company={deal.company}
        deal={{ id: deal.id, reference: deal.reference, title: deal.title }}
        onDone={(id) => navigate(`/admin/contracts/${id}`)}
      />
    </>
  );
}
