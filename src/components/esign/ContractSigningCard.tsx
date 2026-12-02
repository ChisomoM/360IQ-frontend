import { SectionCard } from '@/components/shared/SectionCard'
import { CheckCircle } from '@/components/icons'
import { SigningPanel } from './SigningPanel'
import { useAuth } from '@/lib/context/useAuth'
import { hasPermission, PERMISSIONS } from '@/lib/permissions'
import { formatDate } from '@/lib/format'
import type { Contract } from '@/types/contract'

/**
 * E-signature on the ContractIQ contract screen: "Signed" with the date once
 * everyone has signed, and the signing requests with their actions.
 */
export function ContractSigningCard({ c, onChange }: { c: Contract & { signed_date?: string | null }; onChange?: () => void }) {
  const { user } = useAuth()
  const canSend = hasPermission(user, PERMISSIONS['documents.sign'])
  return (
    <SectionCard
      title="Signature"
      actions={c.signed_date ? (
        <span className="inline-flex h-[1.572rem] items-center gap-1 rounded-pill bg-positive-tint pl-2 pr-2.5 text-xs font-semibold text-positive">
          <CheckCircle size={14} aria-hidden /> Signed {formatDate(c.signed_date)}
        </span>
      ) : undefined}
    >
      <SigningPanel documentId={c.document_id} contractId={c.id} documentTitle={c.title} fileName={c.file_name} canSend={canSend} onChange={onChange} />
    </SectionCard>
  )
}
