import { forwardRef, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { AlertTriangle, ArrowRight, CheckCircle, Download, Loader2, ShieldCheck, XCircle } from '@/components/icons'
import { SignatureCreator, type CreatedSignature } from './SignatureCreator'
import { signer, SignError, type Creds } from '@/lib/api/esign'
import { FIELD_LABEL, initialsOf, readingOrder } from '@/lib/esign'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { SignerField, SigningView } from '@/types/esign'

pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()

type Sheet = null | 'signature' | 'initials' | { text: SignerField } | 'review' | 'decline' | 'privacy'

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

/**
 * The signing page body: the document with this person's fields highlighted, and
 * nothing else from the organisation. Mobile first: big tap targets, a sticky bar
 * with "Next field", fields placed in page fractions so zooming keeps them right.
 */
export function SigningExperience({ creds, onSessionLost }: { creds: Creds; onSessionLost: () => void }) {
  const [view, setView] = useState<SigningView | null>(null)
  const [pdf, setPdf] = useState<ArrayBuffer | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [width, setWidth] = useState(360)
  const [sheet, setSheet] = useState<Sheet>(null)
  const [signature, setSignature] = useState<CreatedSignature | null>(null)
  const [initials, setInitials] = useState<CreatedSignature | null>(null)
  const [draftSig, setDraftSig] = useState<CreatedSignature | null>(null)
  const [values, setValues] = useState<Record<string, string>>({})
  const [textDraft, setTextDraft] = useState('')
  const [consent, setConsent] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [finished, setFinished] = useState<null | 'signed' | 'approved' | 'declined'>(null)
  const [focusId, setFocusId] = useState<string | null>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const fieldRefs = useRef<Record<string, HTMLButtonElement | null>>({})

  const fail = useCallback((e: unknown) => {
    if (e instanceof SignError && e.status === 401) { onSessionLost(); return }
    setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.')
  }, [onSessionLost])

  const load = useCallback(async () => {
    try {
      const v = await signer.view(creds)
      setView(v)
      setPdf(await signer.document(creds))
    } catch (e) { fail(e) }
  }, [creds, fail])

  useEffect(() => { void load() }, [load])

  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(Math.min(el.clientWidth, 900)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [view])

  const fields = useMemo(() => readingOrder(view?.fields ?? []), [view])
  const filled = useCallback((f: SignerField) => {
    switch (f.type) {
      case 'SIGNATURE': return !!signature
      case 'INITIALS': return !!initials
      case 'DATE': return true
      case 'NAME': return (values[f.id] ?? view?.recipient_name ?? '').trim() !== ''
      case 'TEXT': return (values[f.id] ?? '').trim() !== ''
    }
  }, [signature, initials, values, view])
  const required = fields.filter((f) => f.required)
  const left = required.filter((f) => !filled(f))
  const file = useMemo(() => (pdf ? { data: new Uint8Array(pdf.slice(0)) } : null), [pdf])

  const goNext = () => {
    const next = left[0] ?? fields.find((f) => !filled(f))
    if (!next) { setSheet('review'); return }
    setFocusId(next.id)
    fieldRefs.current[next.id]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    window.setTimeout(() => fieldRefs.current[next.id]?.focus({ preventScroll: true }), 350)
  }

  const openField = (f: SignerField) => {
    if (!view?.can_act) return
    setFocusId(f.id)
    if (f.type === 'SIGNATURE') { setDraftSig(signature); setSheet('signature') }
    else if (f.type === 'INITIALS') { setDraftSig(initials); setSheet('initials') }
    else if (f.type === 'TEXT' || f.type === 'NAME') {
      setTextDraft(values[f.id] ?? (f.type === 'NAME' ? view.recipient_name : ''))
      setSheet({ text: f })
    }
  }

  const submit = async () => {
    if (!view) return
    setBusy(true)
    setError(null)
    try {
      if (view.role === 'APPROVER') {
        await signer.approve(creds, view.consent_version, view.privacy_version)
        setFinished('approved')
      } else {
        await signer.sign(creds, {
          consent, consent_version: view.consent_version, privacy_version: view.privacy_version,
          signature_method: signature!.method, signature: signature!.dataUrl, initials: initials?.dataUrl, values,
        })
        setFinished('signed')
      }
      setSheet(null)
      setView(await signer.view(creds))
    } catch (e) { fail(e) } finally { setBusy(false) }
  }

  const decline = async () => {
    setBusy(true)
    setError(null)
    try {
      await signer.decline(creds, reason)
      setFinished('declined')
      setSheet(null)
      setView(await signer.view(creds))
    } catch (e) { fail(e) } finally { setBusy(false) }
  }

  const download = async () => {
    setBusy(true)
    try {
      const { blob } = await signer.copy(creds)
      const suffix = view?.envelope_status === 'COMPLETED' ? ' (signed)' : view?.status === 'SIGNED' ? ' (your copy)' : ''
      save(blob, `${view?.title ?? 'document'}${suffix}.pdf`)
    } catch (e) { fail(e) } finally { setBusy(false) }
  }

  if (error && !view) {
    return <Notice tone="risk" title="This page could not be loaded" text={error} />
  }
  if (!view) {
    return <div className="flex min-h-[50vh] items-center justify-center text-text-muted"><Loader2 className="animate-spin" aria-label="Loading" /></div>
  }

  const isSigner = view.role === 'SIGNER'
  const done = finished !== null || view.done

  if (done) {
    const declined = finished === 'declined' || view.status === 'DECLINED' || view.status === 'REJECTED'
    return (
      <div className="mx-auto max-w-lg space-y-5 px-4 py-10 text-center">
        {declined ? <XCircle size={44} className="mx-auto text-text-secondary" aria-hidden /> : <CheckCircle size={44} className="mx-auto text-positive" aria-hidden />}
        <h1 className="text-2xl font-semibold text-text-primary">
          {declined ? 'You declined this document' : view.status === 'APPROVED' ? 'Approved' : 'Signed'}
        </h1>
        <p className="text-text-secondary">
          {declined
            ? `${view.sender_name} has been told, with your reason.`
            : view.envelope_status === 'COMPLETED'
              ? 'Everyone has signed. The sealed copy has been emailed to you, and you can download it here.'
              : view.sealing
                ? 'Everyone has signed. The sealed copy is being made and will be emailed to you shortly.'
                : 'Thank you. When everyone has signed, the sealed copy will be emailed to you.'}
        </p>
        {!declined && view.can_download && (
          <Button size="lg" className="min-h-12 w-full sm:w-auto" onClick={download} disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Download />} Download {view.envelope_status === 'COMPLETED' ? 'the signed copy' : 'your copy'}
          </Button>
        )}
        {error && <p role="alert" className="text-sm text-risk">{error}</p>}
        <p className="text-xs text-text-muted">You can close this page.</p>
      </div>
    )
  }

  const canAct = view.can_act
  return (
    <div className="pb-28">
      <div className="mx-auto max-w-3xl space-y-3 px-4 pt-4">
        <div>
          <p className="text-sm text-text-secondary">{view.sender_name}{view.organisation ? ` · ${view.organisation}` : ''}</p>
          <h1 className="text-xl font-semibold text-text-primary">{view.title}</h1>
          {view.expires_at && canAct && <p className="text-sm text-text-muted">Please respond by {formatDate(view.expires_at)}</p>}
        </div>
        {view.message && <p className="whitespace-pre-wrap rounded-md border-l-4 border-border bg-surface-2 px-3 py-2 text-sm text-text-secondary">{view.message}</p>}
        {!canAct && view.role !== 'VIEWER' && (
          <Notice tone="neutral" title="Nothing to do here now" text={view.envelope_status === 'COMPLETED' ? 'This document is completed.' : 'This request is not open for a response.'} />
        )}
        {isSigner && canAct && (
          <p className="text-sm text-text-secondary">
            Tap each highlighted field to fill it in. {required.length > 0 && <span className="font-medium text-text-primary">{required.length - left.length} of {required.length} required fields done.</span>}
          </p>
        )}
      </div>

      <div ref={wrap} className="mx-auto mt-3 max-w-3xl px-2 sm:px-4">
        {file && (
          <Document file={file} loading={<div className="py-20 text-center text-text-muted"><Loader2 className="mx-auto animate-spin" /></div>}
            error={<Notice tone="risk" title="The document could not be shown" text="Try again, or download it." />}>
            {Array.from({ length: view.pages || 1 }, (_, i) => i + 1).map((n) => (
              <div key={n} className="relative mx-auto mb-3 w-fit bg-white shadow-sm ring-1 ring-border" aria-label={`Page ${n}`}>
                <Page pageNumber={n} width={width - 8} renderAnnotationLayer={false} renderTextLayer={false} />
                {fields.filter((f) => f.page === n).map((f) => (
                  <FieldBox
                    key={f.id}
                    f={f}
                    ref={(el) => { fieldRefs.current[f.id] = el }}
                    focused={focusId === f.id}
                    filled={filled(f)}
                    disabled={!canAct}
                    today={view.today}
                    name={view.recipient_name}
                    value={values[f.id]}
                    signature={signature?.dataUrl}
                    initials={initials?.dataUrl}
                    onOpen={() => openField(f)}
                  />
                ))}
              </div>
            ))}
          </Document>
        )}
      </div>

      {/* sticky action bar */}
      {(canAct || view.can_download) && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-2">
            {canAct && isSigner && (
              left.length > 0
                ? <Button className="min-h-12 flex-1" size="lg" onClick={goNext}><ArrowRight /> Next field <span className="font-normal opacity-80">({left.length} left)</span></Button>
                : <Button className="min-h-12 flex-1" size="lg" onClick={() => setSheet('review')}><CheckCircle /> Review and sign</Button>
            )}
            {canAct && view.role === 'APPROVER' && (
              <Button className="min-h-12 flex-1" size="lg" onClick={() => setSheet('review')}><CheckCircle /> Approve</Button>
            )}
            {canAct && (
              <Button variant="secondary" className="min-h-12" size="lg" onClick={() => { setReason(''); setSheet('decline') }}>
                {view.role === 'APPROVER' ? 'Reject' : 'Decline'}
              </Button>
            )}
            {!canAct && view.can_download && (
              <Button className="min-h-12 flex-1" size="lg" onClick={download} disabled={busy}><Download /> Download</Button>
            )}
          </div>
        </div>
      )}

      {/* create a signature or initials */}
      <Dialog open={sheet === 'signature' || sheet === 'initials'} onOpenChange={(o) => !o && setSheet(null)}>
        <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{sheet === 'initials' ? 'Your initials' : 'Your signature'}</DialogTitle>
            <DialogDescription>Draw it, type it, or upload a picture of it. It is used for every {sheet === 'initials' ? 'initials' : 'signature'} field.</DialogDescription>
          </DialogHeader>
          <SignatureCreator
            key={String(sheet)}
            name={sheet === 'initials' ? initialsOf(view.recipient_name) : view.recipient_name}
            label={sheet === 'initials' ? 'initials' : 'signature'}
            onChange={setDraftSig}
          />
          <DialogFooter>
            <Button variant="secondary" className="min-h-11" onClick={() => setSheet(null)}>Cancel</Button>
            <Button className="min-h-11" disabled={!draftSig} onClick={() => {
              if (sheet === 'initials') setInitials(draftSig); else setSignature(draftSig)
              setSheet(null)
            }}>Use this {sheet === 'initials' ? 'initials' : 'signature'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* text and name fields */}
      <Dialog open={typeof sheet === 'object' && sheet !== null && 'text' in sheet} onOpenChange={(o) => !o && setSheet(null)}>
        <DialogContent className="max-w-lg">
          {typeof sheet === 'object' && sheet !== null && 'text' in sheet && (
            <>
              <DialogHeader>
                <DialogTitle>{sheet.text.label || FIELD_LABEL[sheet.text.type]}</DialogTitle>
                <DialogDescription>{sheet.text.required ? 'Required.' : 'Optional.'}</DialogDescription>
              </DialogHeader>
              <Input autoFocus value={textDraft} onChange={(e) => setTextDraft(e.target.value)} className="h-12 text-base"
                maxLength={sheet.text.type === 'NAME' ? 120 : 500} aria-label={sheet.text.label || FIELD_LABEL[sheet.text.type]} />
              <DialogFooter>
                <Button variant="secondary" className="min-h-11" onClick={() => setSheet(null)}>Cancel</Button>
                <Button className="min-h-11" onClick={() => {
                  const f = (sheet as { text: SignerField }).text
                  setValues((v) => ({ ...v, [f.id]: textDraft }))
                  setSheet(null)
                }}>Done</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* review, consent and sign */}
      <Dialog open={sheet === 'review'} onOpenChange={(o) => !o && setSheet(null)}>
        <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{view.role === 'APPROVER' ? 'Approve this document' : 'Sign this document'}</DialogTitle>
            <DialogDescription>{view.title}</DialogDescription>
          </DialogHeader>
          {isSigner && signature && (
            <div className="rounded-md border border-border bg-white p-3">
              <p className="mb-1 text-xs text-text-muted">Your signature</p>
              <img src={signature.dataUrl} alt="Your signature" className="max-h-20" />
            </div>
          )}
          <label className="flex items-start gap-3 rounded-md border border-border p-3">
            <Checkbox checked={consent} onCheckedChange={(v) => setConsent(v === true)} className="mt-0.5 size-5" aria-describedby="consent-text" />
            <span id="consent-text" className="text-sm text-text-primary">{view.consent_text}</span>
          </label>
          <p className="text-xs text-text-muted">
            Read the <button type="button" className="underline" onClick={() => setSheet('privacy')}>privacy notice</button> on how your details are used.
          </p>
          {error && <p role="alert" className="text-sm text-risk">{error}</p>}
          <DialogFooter>
            <Button variant="secondary" className="min-h-11" onClick={() => setSheet(null)}>Back</Button>
            <Button className="min-h-11" disabled={!consent || busy || (isSigner && (!signature || left.length > 0))} onClick={submit}>
              {busy && <Loader2 className="animate-spin" />} {view.role === 'APPROVER' ? 'Approve' : 'Sign'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* decline or reject */}
      <Dialog open={sheet === 'decline'} onOpenChange={(o) => !o && setSheet(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{view.role === 'APPROVER' ? 'Reject this document' : 'Decline to sign'}</DialogTitle>
            <DialogDescription>{view.sender_name} will see your reason. The request stops for everyone.</DialogDescription>
          </DialogHeader>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={4} maxLength={1000} placeholder="Your reason" aria-label="Your reason" className="text-base" />
          {error && <p role="alert" className="text-sm text-risk">{error}</p>}
          <DialogFooter>
            <Button variant="secondary" className="min-h-11" onClick={() => setSheet(null)}>Back</Button>
            <Button variant="destructive" className="min-h-11" disabled={!reason.trim() || busy} onClick={decline}>
              {busy && <Loader2 className="animate-spin" />} {view.role === 'APPROVER' ? 'Reject' : 'Decline'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PrivacyDialog open={sheet === 'privacy'} onClose={() => setSheet('review')} text={view.privacy_text} version={view.privacy_version} />
    </div>
  )
}

const FieldBox = forwardRef<HTMLButtonElement, {
  f: SignerField; focused: boolean; filled: boolean; disabled: boolean; today: string; name: string
  value?: string; signature?: string; initials?: string; onOpen: () => void
}>(function FieldBox({ f, focused, filled, disabled, today, name, value, signature, initials, onOpen }, ref) {
  const label = f.label || FIELD_LABEL[f.type]
  let content: React.ReactNode = <span className="truncate px-1 text-[11px] font-semibold">{label}{f.required ? '' : ' (optional)'}</span>
  if (f.value) content = <span className="truncate px-1 text-[11px]">{f.type === 'SIGNATURE' || f.type === 'INITIALS' ? 'Signed' : f.value}</span>
  else if (f.type === 'SIGNATURE' && signature) content = <img src={signature} alt="" className="h-full w-full object-contain" />
  else if (f.type === 'INITIALS' && initials) content = <img src={initials} alt="" className="h-full w-full object-contain" />
  else if (f.type === 'DATE') content = <span className="truncate px-1 text-[11px]">{today}</span>
  else if ((f.type === 'NAME' || f.type === 'TEXT') && (value ?? (f.type === 'NAME' ? name : ''))) content = <span className="truncate px-1 text-[11px]">{value ?? name}</span>
  return (
    <button
      ref={ref}
      type="button"
      onClick={onOpen}
      disabled={disabled || f.type === 'DATE'}
      aria-label={`${label}${filled ? ', filled' : f.required ? ', required' : ''}`}
      style={{ left: `${f.x * 100}%`, top: `${f.y * 100}%`, width: `${f.w * 100}%`, height: `${f.h * 100}%` }}
      className={cn(
        'absolute flex items-center justify-center overflow-hidden rounded-sm border-2 text-left',
        // the tap area reaches about 48 px even when the field is small
        'before:absolute before:-inset-x-1 before:-inset-y-4 before:content-[""]',
        filled ? 'border-positive/70 bg-positive-tint/40 text-text-primary' : 'border-amber-500 bg-amber-100/80 text-amber-900',
        focused && 'ring-4 ring-primary/40',
      )}
    >
      {content}
    </button>
  )
})

function Notice({ tone, title, text }: { tone: 'risk' | 'neutral'; title: string; text: string }) {
  return (
    <div role={tone === 'risk' ? 'alert' : 'status'} className={cn('mx-auto flex max-w-lg items-start gap-3 rounded-md p-4', tone === 'risk' ? 'bg-risk-tint text-risk' : 'bg-surface-2 text-text-secondary')}>
      {tone === 'risk' ? <AlertTriangle className="mt-0.5 shrink-0" /> : <ShieldCheck className="mt-0.5 shrink-0" />}
      <div>
        <p className="font-semibold">{title}</p>
        <p className="text-sm">{text}</p>
      </div>
    </div>
  )
}

export function PrivacyDialog({ open, onClose, text, version }: { open: boolean; onClose: () => void; text: string; version?: string }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Privacy notice</DialogTitle>
          <DialogDescription>How your details are used for this signature{version ? ` (${version})` : ''}.</DialogDescription>
        </DialogHeader>
        <p className="text-sm leading-relaxed text-text-primary">{text}</p>
        <DialogFooter><Button className="min-h-11" onClick={onClose}>Close</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
