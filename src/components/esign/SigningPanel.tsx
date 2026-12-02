import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { AlertTriangle, Bell, Download, FileSignature, Loader2, MoreHorizontal, RefreshCw, ScrollText, ShieldCheck, XCircle } from '@/components/icons'
import { EnvelopeStatusBadge, RecipientStatusBadge } from './ESignStatus'
import { SendForSignature } from './SendForSignature'
import {
  cancelEnvelope, deleteDraft, downloadAudit, downloadSigned, getEnvelope, listEnvelopes, remind, replaceEmail, resendLink, restartEnvelope,
} from '@/lib/api/esign'
import { EMAIL_RE, ROLE_LABEL } from '@/lib/esign'
import { formatDate, formatDateTime } from '@/lib/format'
import type { Envelope, ESignRecipient } from '@/types/esign'

const EVENT_WORD: Record<string, string> = {
  CREATED: 'Draft created', SENT: 'Sent', LINK_EMAILED: 'Link emailed', EMAIL_FAILED: 'Email failed', LINK_OPENED: 'Link opened',
  CODE_SENT: 'Code emailed', CODE_FAILED: 'Wrong code', LOCKED: 'Locked out', VERIFIED: 'Verified', VIEWED: 'Viewed the document',
  SIGNED: 'Signed', APPROVED: 'Approved', REJECTED: 'Rejected', DECLINED: 'Declined', REMINDED: 'Reminder sent',
  LINK_RESENT: 'New link sent', EMAIL_REPLACED: 'Email replaced', CANCELLED: 'Cancelled', EXPIRY_WARNING: 'Expiry warning sent',
  EXPIRED: 'Expired', ALL_SIGNED: 'Everyone has signed', COMPLETED: 'Sealed and saved as a new version', CONTRACT_UPDATED: 'Contract marked signed',
  COPY_DOWNLOADED: 'Copy downloaded', COPY_EMAILED: 'Signed copy emailed', AUDIT_DOWNLOADED: 'Audit trail downloaded',
}

const METHOD_WORD: Record<string, string> = { EMAIL_CODE: 'emailed code', LINK: 'link', ACCESS_CODE: 'access code', APP_SESSION: '360IQ login' }

function when(r: ESignRecipient): string {
  const t = r.status_at ? formatDateTime(r.status_at) : ''
  return t
}

/**
 * E-signature on a document or a contract: the requests, each person's status
 * and time, and the sender's actions. Additive: it sits beside the existing cards.
 */
export function SigningPanel({ documentId, contractId, documentTitle, fileName, fileType, canSend, onChange }: {
  documentId: string
  contractId?: string | null
  documentTitle: string
  fileName?: string
  fileType?: string
  canSend: boolean
  onChange?: () => void
}) {
  const [items, setItems] = useState<Envelope[] | null>(null)
  const [open, setOpen] = useState<Envelope | null>(null)
  const [composer, setComposer] = useState<{ draft: Envelope | null } | null>(null)

  const load = useCallback(async () => {
    try { setItems(await listEnvelopes(contractId ? { contractId } : { documentId })) } catch { setItems([]) }
  }, [documentId, contractId])

  useEffect(() => { void load() }, [load])

  // ?signing=<id> (from a notification email) opens that request
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('signing')
    if (id && items?.some((e) => e.id === id)) getEnvelope(id).then(setOpen).catch(() => undefined)
  }, [items])

  const active = items?.find((e) => ['SENT', 'VIEWED', 'PARTIALLY_SIGNED'].includes(e.status))
  const refresh = async (env?: Envelope) => {
    await load()
    if (env) setOpen(env)
    onChange?.()
  }

  return (
    <div className="space-y-3">
      {items === null ? <Loader2 className="animate-spin text-text-muted" aria-label="Loading" /> : items.length === 0 ? (
        <p className="text-sm text-text-muted">Not sent for signature yet.</p>
      ) : (
        <ul className="space-y-2">
          {items.slice(0, 5).map((e) => {
            const acting = e.recipients.filter((r) => r.role === 'SIGNER' || r.role === 'APPROVER')
            const doneN = acting.filter((r) => r.status === 'SIGNED' || r.status === 'APPROVED').length
            return (
              <li key={e.id}>
                <button type="button" onClick={() => getEnvelope(e.id).then(setOpen)} className="w-full rounded-md border border-border p-3 text-left hover:bg-surface-2">
                  <div className="flex items-center justify-between gap-2">
                    <EnvelopeStatusBadge status={e.status} sealing={e.sealing} />
                    <span className="text-xs text-text-muted">{formatDate(e.completed_at ?? e.sent_at ?? e.created_at)}</span>
                  </div>
                  <p className="mt-1 text-sm text-text-secondary">{doneN} of {acting.length} done · {e.recipients.map((r) => r.name).join(', ')}</p>
                  {e.document_changed && <p className="mt-1 flex items-center gap-1 text-xs text-caution"><AlertTriangle size={14} /> The document changed after sending</p>}
                  {e.recipients.some((r) => r.status === 'EMAIL_FAILED') && <p className="mt-1 flex items-center gap-1 text-xs text-risk"><AlertTriangle size={14} /> An email could not be delivered</p>}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {canSend && !active && (
        <Button variant="secondary" size="sm" onClick={() => setComposer({ draft: null })}><FileSignature /> Send for signature</Button>
      )}

      {composer && (
        <SendForSignature open onClose={() => setComposer(null)} documentId={documentId} documentTitle={documentTitle}
          fileName={fileName} fileType={fileType} contractId={contractId} draft={composer.draft}
          onDone={(env) => { setComposer(null); void refresh(env) }} />
      )}
      {open && (
        <EnvelopeDialog env={open} canSend={canSend} onClose={() => setOpen(null)} onChanged={refresh}
          onEditDraft={(d) => { setOpen(null); setComposer({ draft: d }) }} />
      )}
    </div>
  )
}

function EnvelopeDialog({ env, canSend, onClose, onChanged, onEditDraft }: {
  env: Envelope; canSend: boolean; onClose: () => void; onChanged: (e?: Envelope) => Promise<void>; onEditDraft: (d: Envelope) => void
}) {
  const [busy, setBusy] = useState<string | null>(null)
  const [replace, setReplace] = useState<ESignRecipient | null>(null)
  const [cancel, setCancel] = useState(false)
  const [trail, setTrail] = useState(false)
  const open = ['SENT', 'VIEWED', 'PARTIALLY_SIGNED'].includes(env.status) && !env.sealing
  const act = async (label: string, f: () => Promise<Envelope | void>, ok: string) => {
    setBusy(label)
    try {
      const r = await f()
      toast.success(ok)
      await onChanged(r ?? undefined)
    } catch (e) { toast.error((e as Error).message) } finally { setBusy(null) }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">{env.title} <EnvelopeStatusBadge status={env.status} sealing={env.sealing} /></DialogTitle>
          <DialogDescription>
            {env.sent_at ? `Sent ${formatDate(env.sent_at)} by ${env.sender_name}` : 'Not sent yet'}
            {env.expires_at && open ? ` · expires ${formatDate(env.expires_at)}` : ''}
            {env.completed_at && env.status === 'COMPLETED' ? ` · completed ${formatDate(env.sealed_at ?? env.completed_at)}` : ''}
            {' · '}{env.signing_order === 'SEQUENTIAL' ? 'in order' : 'all at once'} · verified by {METHOD_WORD[env.verify_method]}
          </DialogDescription>
        </DialogHeader>

        {env.document_changed && open && (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-md bg-caution-tint p-3 text-sm">
            <AlertTriangle className="shrink-0 text-caution" />
            <p className="flex-1 text-text-primary">The document changed after sending. People are signing version {env.original_version}, as sent.</p>
            {canSend && <Button size="sm" variant="secondary" disabled={!!busy} onClick={() => act('restart', () => restartEnvelope(env.id), 'Cancelled. A new draft with the same people and fields is ready to send.')}>
              <RefreshCw /> Cancel and resend
            </Button>}
          </div>
        )}

        <ul className="divide-y divide-border rounded-md border border-border">
          {env.recipients.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{env.signing_order === 'SEQUENTIAL' && (r.role === 'SIGNER' || r.role === 'APPROVER') ? `${r.order}. ` : ''}{r.name}</p>
                <p className="truncate text-xs text-text-muted">{r.email} · {ROLE_LABEL[r.role]}</p>
                {r.decline_reason && <p className="mt-1 text-xs text-risk">Reason: {r.decline_reason}</p>}
                {r.locked_until && new Date(r.locked_until) > new Date() && <p className="mt-1 text-xs text-caution">Locked out until {formatDateTime(r.locked_until)}</p>}
              </div>
              <div className="text-right">
                <RecipientStatusBadge status={r.status} />
                <p className="mt-1 text-xs text-text-muted">{when(r)}</p>
              </div>
              {canSend && open && (r.role === 'SIGNER' || r.role === 'APPROVER' || r.role === 'VIEWER') && ['SENT', 'VIEWED', 'EMAIL_FAILED', 'WAITING'].includes(r.status) && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`Actions for ${r.name}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {(r.status === 'SENT' || r.status === 'VIEWED') && r.role !== 'VIEWER' && (
                      <DropdownMenuItem onSelect={() => act('remind', () => remind(env.id, r.id), `Reminder sent to ${r.name}`)}>Send reminder</DropdownMenuItem>
                    )}
                    {r.status !== 'WAITING' && (
                      <DropdownMenuItem onSelect={() => act('resend', () => resendLink(env.id, r.id), `New link sent to ${r.name}. The old link no longer works.`)}>Resend link</DropdownMenuItem>
                    )}
                    <DropdownMenuItem onSelect={() => setReplace(r)}>Replace email</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </li>
          ))}
        </ul>

        {env.status === 'COMPLETED' && (
          <p className="flex items-start gap-2 text-xs text-text-muted">
            <ShieldCheck size={16} className="shrink-0 text-positive" />
            Sealed copy saved as version {env.final_version}. SHA-256 before {env.original_hash.slice(0, 12)}…, after {env.final_hash.slice(0, 12)}…
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {canSend && open && <Button size="sm" variant="secondary" disabled={!!busy} onClick={() => act('remind', () => remind(env.id), 'Reminders sent')}><Bell /> Send reminder to everyone waiting</Button>}
          {env.status === 'DRAFT' && canSend && (
            <>
              <Button size="sm" onClick={() => onEditDraft(env)}>Continue draft</Button>
              <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => act('delete', async () => { await deleteDraft(env.id); onClose() }, 'Draft deleted')}>Delete draft</Button>
            </>
          )}
          {env.status !== 'DRAFT' && (
            <>
              <Button size="sm" variant="secondary" onClick={() => setTrail(true)}><ScrollText /> Audit trail</Button>
              <Button size="sm" variant="secondary" onClick={() => downloadSigned(env.id)}><Download /> {env.status === 'COMPLETED' ? 'Signed PDF' : 'Sent PDF'}</Button>
            </>
          )}
          {canSend && open && <Button size="sm" variant="ghost" className="text-risk" onClick={() => setCancel(true)}><XCircle /> Cancel request</Button>}
          {canSend && ['DECLINED', 'EXPIRED', 'CANCELLED'].includes(env.status) && (
            <Button size="sm" variant="secondary" disabled={!!busy} onClick={() => act('restart', () => restartEnvelope(env.id), 'A new draft with the same people and fields is ready.')}><RefreshCw /> Send again</Button>
          )}
        </div>

        {replace && <ReplaceDialog r={replace} onClose={() => setReplace(null)} onSave={(email, name) => act('replace', () => replaceEmail(env.id, replace.id, email, name), `Sent to ${email}. The old link no longer works.`).then(() => setReplace(null))} />}
        {cancel && <CancelDialog onClose={() => setCancel(false)} onSave={(reason) => act('cancel', () => cancelEnvelope(env.id, reason), 'Request cancelled').then(() => setCancel(false))} />}
        {trail && <TrailDialog env={env} onClose={() => setTrail(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function ReplaceDialog({ r, onClose, onSave }: { r: ESignRecipient; onClose: () => void; onSave: (email: string, name: string) => void }) {
  const [email, setEmail] = useState('')
  const [name, setName] = useState(r.name)
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Replace {r.name}'s email</DialogTitle>
          <DialogDescription>A new link goes to the new address; the old link stops working.</DialogDescription>
        </DialogHeader>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" aria-label="Name" />
        <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="New email" type="email" aria-label="New email" />
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button disabled={!EMAIL_RE.test(email.trim())} onClick={() => onSave(email.trim(), name.trim())}>Replace and send</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function CancelDialog({ onClose, onSave }: { onClose: () => void; onSave: (reason: string) => void }) {
  const [reason, setReason] = useState('')
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Cancel this request?</DialogTitle>
          <DialogDescription>Everyone's links stop working at once, and those still waiting are told.</DialogDescription>
        </DialogHeader>
        <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (optional, shown to them)" rows={3} aria-label="Reason" />
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>Keep it</Button>
          <Button variant="destructive" onClick={() => onSave(reason)}>Cancel request</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function TrailDialog({ env, onClose }: { env: Envelope; onClose: () => void }) {
  const names = Object.fromEntries(env.recipients.map((r) => [r.id, r.name]))
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Audit trail</DialogTitle>
          <DialogDescription className="flex items-center gap-1">
            {env.chain_verified ? <><ShieldCheck size={14} className="text-positive" /> Every entry is intact (hash chain verified).</> : <><AlertTriangle size={14} className="text-risk" /> The chain does not verify.</>}
          </DialogDescription>
        </DialogHeader>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => downloadAudit(env.id, 'pdf')}><Download /> Certificate (PDF)</Button>
          <Button size="sm" variant="secondary" onClick={() => downloadAudit(env.id, 'json')}><Download /> Full trail (JSON)</Button>
        </div>
        <ol className="space-y-2">
          {(env.events ?? []).map((e) => (
            <li key={e.id} className="rounded-md border border-border p-2 text-sm">
              <div className="flex flex-wrap justify-between gap-2">
                <span className="font-medium">{EVENT_WORD[e.event] ?? e.event}{e.recipient_id && names[e.recipient_id] ? ` · ${names[e.recipient_id]}` : ''}</span>
                <span className="text-xs text-text-muted">{formatDateTime(e.created_at)}</span>
              </div>
              <p className="text-xs text-text-muted">
                {e.actor_kind === 'SYSTEM' ? '360IQ' : `${e.actor_name}${e.actor_email ? ` <${e.actor_email}>` : ''}`}
                {e.ip ? ` · IP ${e.ip}` : ''}{e.verify_method ? ` · verified by ${METHOD_WORD[e.verify_method] ?? e.verify_method}` : ''}
              </p>
              {e.device && <p className="truncate text-xs text-text-muted" title={e.device}>{e.device}</p>}
              <p className="font-mono text-[10px] text-text-muted">doc {e.document_hash.slice(0, 16)}… · entry {e.seq}</p>
            </li>
          ))}
        </ol>
      </DialogContent>
    </Dialog>
  )
}
