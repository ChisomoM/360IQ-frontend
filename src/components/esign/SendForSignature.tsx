import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import { toast } from 'sonner'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { AlertTriangle, Calendar, Edit2, Loader2, PenLine, Search, Send, Trash2, Type, User, UserPlus, X } from '@/components/icons'
import {
  contractSigners, createEnvelope, documentPdf, searchPeople, updateEnvelope,
} from '@/lib/api/esign'
import { EMAIL_RE, FIELD_LABEL, FIELD_SIZE, NOT_PDF, PERSON_COLOURS, ROLE_HINT, ROLE_LABEL, checkFields, checkPeople, isPdfName } from '@/lib/esign'
import { cn } from '@/lib/utils'
import type {
  DraftField, DraftRecipient, Envelope, EnvelopeInput, FieldType, Person, RecipientRole, SigningOrder, VerifyMethod,
} from '@/types/esign'

pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()

let seq = 0
const newKey = () => `k${Date.now().toString(36)}${(seq++).toString(36)}`

interface Props {
  open: boolean
  onClose: () => void
  onDone: (env: Envelope) => void
  documentId: string
  documentTitle: string
  fileName?: string
  fileType?: string
  contractId?: string | null
  /** an existing draft to continue */
  draft?: Envelope | null
}

type Step = 'people' | 'fields' | 'send'

export function SendForSignature({ open, onClose, onDone, documentId, documentTitle, fileName, fileType, contractId, draft }: Props) {
  const pdfOk = isPdfName(fileName, fileType)
  const [step, setStep] = useState<Step>('people')
  const [people, setPeople] = useState<DraftRecipient[]>([])
  const [fields, setFields] = useState<DraftField[]>([])
  const [order, setOrder] = useState<SigningOrder>('PARALLEL')
  const [verify, setVerify] = useState<VerifyMethod>('EMAIL_CODE')
  const [title, setTitle] = useState(documentTitle)
  const [message, setMessage] = useState('')
  const [expiry, setExpiry] = useState(14)
  const [warn, setWarn] = useState(2)
  const [remindEvery, setRemindEvery] = useState(3)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [pdf, setPdf] = useState<ArrayBuffer | null>(null)
  const [pdfErr, setPdfErr] = useState<string | null>(null)

  // reset or load a draft when opened
  useEffect(() => {
    if (!open) return
    setStep('people'); setErr(null)
    if (draft) {
      const keyOf: Record<string, string> = {}
      setPeople(draft.recipients.map((r) => {
        keyOf[r.id] = r.id
        return { key: r.id, name: r.name, email: r.email, role: r.role, order: r.order, user_id: r.user_id ?? undefined, contact_id: r.contact_id ?? undefined }
      }))
      setFields(draft.fields.map((f) => ({ key: f.id, recipient_key: keyOf[f.recipient_id], type: f.type, page: f.page, x: f.x, y: f.y, w: f.w, h: f.h, required: f.required, label: f.label })))
      setOrder(draft.signing_order); setVerify(draft.verify_method); setTitle(draft.title); setMessage(draft.message)
      setExpiry(draft.expiry_days); setWarn(draft.warn_days); setRemindEvery(draft.remind_every)
    } else {
      setPeople([]); setFields([]); setOrder('PARALLEL'); setVerify('EMAIL_CODE'); setTitle(documentTitle); setMessage('')
      setExpiry(14); setWarn(2); setRemindEvery(3)
      if (contractId) {
        contractSigners(contractId).then((list) => {
          setPeople((cur) => cur.length ? cur : list.map((p) => ({
            key: newKey(), name: p.name, email: p.email, role: 'SIGNER' as RecipientRole, order: 1,
            contact_id: p.contact_id, contract_signer_id: p.contract_signer_id,
          })))
        }).catch(() => undefined)
      }
    }
  }, [open, draft, documentTitle, contractId])

  useEffect(() => {
    if (!open || !pdfOk || pdf) return
    documentPdf(documentId).then(setPdf).catch((e) => setPdfErr(e.message === 'NOT_PDF' ? NOT_PDF : 'The document could not be loaded.'))
  }, [open, pdfOk, pdf, documentId])

  const signers = people.filter((p) => p.role === 'SIGNER')
  const colourOf = useCallback((key: string) => PERSON_COLOURS[Math.max(0, people.findIndex((p) => p.key === key)) % PERSON_COLOURS.length], [people])

  const next = () => {
    setErr(null)
    if (step === 'people') {
      const e = checkPeople(people, verify)
      if (e) { setErr(e); return }
      // fields of people who are no longer signers go
      setFields((fs) => fs.filter((f) => signers.some((s) => s.key === f.recipient_key)))
      setStep(signers.length ? 'fields' : 'send')
    } else if (step === 'fields') {
      const e = checkFields(people, fields)
      if (e) { setErr(e); return }
      setStep('send')
    }
  }

  const submit = async (send: boolean) => {
    setErr(null)
    const e = checkPeople(people, verify) ?? checkFields(people, fields)
    if (e) { setErr(e); return }
    const body: EnvelopeInput = {
      document_id: documentId, contract_id: contractId ?? null, title, message, signing_order: order, verify_method: verify,
      expiry_days: expiry, warn_days: warn, remind_every: remindEvery,
      recipients: people.map((p) => ({ ...p, email: p.email.trim(), order: order === 'SEQUENTIAL' ? p.order : 1 })),
      fields: fields.map((f) => ({ recipient_key: f.recipient_key, type: f.type, page: f.page, x: f.x, y: f.y, w: f.w, h: f.h, required: f.required, label: f.label })),
      send,
    }
    setBusy(true)
    try {
      const env = draft ? await updateEnvelope(draft.id, body) : await createEnvelope(body)
      toast.success(send ? 'Sent for signature' : 'Draft saved')
      onDone(env)
    } catch (ex) {
      setErr((ex as Error).message)
    } finally { setBusy(false) }
  }

  const steps: { id: Step; label: string }[] = [
    { id: 'people', label: 'People' }, { id: 'fields', label: 'Fields' }, { id: 'send', label: 'Send' },
  ]

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="flex h-[95vh] max-w-6xl flex-col gap-0 p-0">
        <DialogHeader className="border-b border-border px-5 py-4">
          <DialogTitle>Send for signature</DialogTitle>
          <DialogDescription className="truncate">{documentTitle}</DialogDescription>
          {pdfOk && (
            <ol className="mt-2 flex gap-2 text-xs" aria-label="Steps">
              {steps.map((s, i) => (
                <li key={s.id} className={cn('rounded-pill px-2.5 py-1 font-medium', step === s.id ? 'bg-primary text-primary-foreground' : 'bg-surface-2 text-text-secondary')} aria-current={step === s.id ? 'step' : undefined}>
                  {i + 1}. {s.label}
                </li>
              ))}
            </ol>
          )}
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {!pdfOk ? (
            <div role="alert" className="flex items-start gap-3 rounded-md bg-caution-tint p-4 text-caution">
              <AlertTriangle className="mt-0.5 shrink-0" />
              <p className="text-sm text-text-primary">{NOT_PDF}</p>
            </div>
          ) : step === 'people' ? (
            <PeopleStep people={people} setPeople={setPeople} order={order} setOrder={setOrder} verify={verify} colourOf={colourOf} />
          ) : step === 'fields' ? (
            pdfErr ? <p role="alert" className="text-sm text-risk">{pdfErr}</p>
              : !pdf ? <Loader2 className="animate-spin text-text-muted" />
              : <FieldsStep pdf={pdf} signers={signers} fields={fields} setFields={setFields} colourOf={colourOf} />
          ) : (
            <SendStep {...{ title, setTitle, message, setMessage, verify, setVerify, expiry, setExpiry, warn, setWarn, remindEvery, setRemindEvery, people, setPeople, fields, order }} />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-border px-5 py-3">
          {err && <p role="alert" className="mr-auto text-sm text-risk">{err}</p>}
          <div className="ml-auto flex gap-2">
            {!pdfOk ? <Button variant="secondary" onClick={onClose}>Close</Button> : (
              <>
                {step !== 'people' && <Button variant="secondary" onClick={() => { setErr(null); setStep(step === 'send' && signers.length ? 'fields' : 'people') }}>Back</Button>}
                {step !== 'send' ? <Button onClick={next}>Next</Button> : (
                  <>
                    <Button variant="secondary" onClick={() => submit(false)} disabled={busy}>Save draft</Button>
                    <Button onClick={() => submit(true)} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Send />} Send</Button>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/* ---- step 1: people ---- */

function PeopleStep({ people, setPeople, order, setOrder, verify, colourOf }: {
  people: DraftRecipient[]; setPeople: React.Dispatch<React.SetStateAction<DraftRecipient[]>>
  order: SigningOrder; setOrder: (o: SigningOrder) => void; verify: VerifyMethod; colourOf: (k: string) => string
}) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState<Person[]>([])
  const [searching, setSearching] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')

  useEffect(() => {
    if (q.trim().length < 2) { setResults([]); return }
    setSearching(true)
    const t = window.setTimeout(() => {
      searchPeople(q).then(setResults).catch(() => setResults([])).finally(() => setSearching(false))
    }, 250)
    return () => window.clearTimeout(t)
  }, [q])

  const nextOrder = () => (people.length ? Math.max(...people.map((p) => p.order)) + 1 : 1)
  const add = (p: Omit<DraftRecipient, 'key' | 'order' | 'role'>) => {
    setPeople((cur) => [...cur, { ...p, key: newKey(), role: 'SIGNER', order: order === 'SEQUENTIAL' ? nextOrder() : 1 }])
  }
  const update = (key: string, patch: Partial<DraftRecipient>) => setPeople((cur) => cur.map((p) => (p.key === key ? { ...p, ...patch } : p)))

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
      <div className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="esign-search">Find someone in 360IQ or ProfileIQ</Label>
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" aria-hidden />
            <Input id="esign-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or email" className="pl-9" />
          </div>
          {searching && <Loader2 className="animate-spin text-text-muted" size={16} />}
          {results.length > 0 && (
            <ul className="divide-y divide-border rounded-md border border-border">
              {results.map((r) => (
                <li key={(r.user_id ?? r.contact_id) + r.source}>
                  <button type="button" className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-surface-2"
                    onClick={() => { add({ name: r.name, email: r.email, user_id: r.user_id, contact_id: r.contact_id }); setQ('') }}>
                    <User size={16} className="shrink-0 text-text-muted" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{r.name}</span>
                      <span className="block truncate text-xs text-text-muted">{r.email}{r.company ? ` · ${r.company}` : ''}</span>
                    </span>
                    <span className="text-xs text-text-muted">{r.source === 'USER' ? 'User' : 'ProfileIQ'}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <form className="space-y-2" onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim() || !EMAIL_RE.test(email.trim())) return
          add({ name: name.trim(), email: email.trim() }); setName(''); setEmail('')
        }}>
          <Label>Or type someone in</Label>
          <div className="grid gap-2 sm:grid-cols-2">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" aria-label="Full name" />
            <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" type="email" aria-label="Email" />
          </div>
          <Button type="submit" variant="secondary" size="sm" disabled={!name.trim() || !EMAIL_RE.test(email.trim())}><UserPlus /> Add</Button>
        </form>
        <div className="space-y-2">
          <Label>Signing order</Label>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Signing order">
            {([['PARALLEL', 'All at once', 'Everyone is emailed now'], ['SEQUENTIAL', 'In order', 'The next person is emailed when the previous one finishes']] as const).map(([v, l, h]) => (
              <button key={v} type="button" role="radio" aria-checked={order === v} onClick={() => {
                setOrder(v)
                if (v === 'SEQUENTIAL') setPeople((cur) => cur.map((p, i) => ({ ...p, order: i + 1 })))
              }}
                className={cn('rounded-md border p-3 text-left', order === v ? 'border-primary ring-2 ring-primary/30' : 'border-border')}>
                <span className="block text-sm font-medium">{l}</span>
                <span className="block text-xs text-text-muted">{h}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label>People ({people.length})</Label>
        {people.length === 0 && <p className="rounded-md border border-dashed border-border p-6 text-center text-sm text-text-muted">Nobody yet. Find or type someone.</p>}
        <ul className="space-y-2">
          {people.map((p) => (
            <li key={p.key} className="space-y-2 rounded-md border border-border p-3" style={{ borderLeft: `4px solid ${colourOf(p.key)}` }}>
              <div className="flex items-start gap-2">
                {order === 'SEQUENTIAL' && (
                  <Input type="number" min={1} max={30} value={p.order} onChange={(e) => update(p.key, { order: Math.max(1, Number(e.target.value) || 1) })}
                    className="h-9 w-16" aria-label={`Order of ${p.name}`} />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{p.name}</p>
                  <p className="truncate text-xs text-text-muted">{p.email}{p.contract_signer_id ? ' · contract signer' : ''}</p>
                </div>
                <Select value={p.role} onValueChange={(v) => update(p.key, { role: v as RecipientRole })}>
                  <SelectTrigger className="h-9 w-32" aria-label={`Role of ${p.name}`}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(['SIGNER', 'APPROVER', 'VIEWER', 'CC'] as RecipientRole[]).map((r) => (
                      <SelectItem key={r} value={r}>{ROLE_LABEL[r]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button variant="ghost" size="icon" aria-label={`Remove ${p.name}`} onClick={() => setPeople((cur) => cur.filter((x) => x.key !== p.key))}><X /></Button>
              </div>
              <p className="text-xs text-text-muted">{ROLE_HINT[p.role]}</p>
              {verify === 'ACCESS_CODE' && p.role !== 'CC' && (
                <Input value={p.access_code ?? ''} onChange={(e) => update(p.key, { access_code: e.target.value })} placeholder="Access code you will give them" className="h-9" aria-label={`Access code for ${p.name}`} />
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/* ---- step 2: fields ---- */

const TOOLS: { type: FieldType; Icon: typeof PenLine }[] = [
  { type: 'SIGNATURE', Icon: PenLine }, { type: 'INITIALS', Icon: Edit2 }, { type: 'DATE', Icon: Calendar },
  { type: 'NAME', Icon: User }, { type: 'TEXT', Icon: Type },
]

function FieldsStep({ pdf, signers, fields, setFields, colourOf }: {
  pdf: ArrayBuffer; signers: DraftRecipient[]; fields: DraftField[]
  setFields: React.Dispatch<React.SetStateAction<DraftField[]>>; colourOf: (k: string) => string
}) {
  const [who, setWho] = useState(signers[0]?.key ?? '')
  const [tool, setTool] = useState<FieldType>('SIGNATURE')
  const [pages, setPages] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [width, setWidth] = useState(700)
  const box = useRef<HTMLDivElement>(null)
  const file = useMemo(() => ({ data: new Uint8Array(pdf.slice(0)) }), [pdf])
  const drag = useRef<{ key: string; mode: 'move' | 'size'; sx: number; sy: number; f: DraftField; pw: number; ph: number } | null>(null)

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(Math.min(el.clientWidth - 8, 820)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const place = (page: number, e: React.MouseEvent<HTMLDivElement>) => {
    if (!who || drag.current) return
    const r = e.currentTarget.getBoundingClientRect()
    const size = FIELD_SIZE[tool]
    const x = Math.min(Math.max((e.clientX - r.left) / r.width - size.w / 2, 0), 1 - size.w)
    const y = Math.min(Math.max((e.clientY - r.top) / r.height - size.h / 2, 0), 1 - size.h)
    const f: DraftField = { key: newKey(), recipient_key: who, type: tool, page, x, y, w: size.w, h: size.h, required: true, label: '' }
    setFields((cur) => [...cur, f])
    setSelected(f.key)
  }

  const startDrag = (e: React.PointerEvent, f: DraftField, mode: 'move' | 'size') => {
    e.stopPropagation()
    const page = (e.currentTarget as HTMLElement).closest('[data-page]') as HTMLElement
    const r = page.getBoundingClientRect()
    drag.current = { key: f.key, mode, sx: e.clientX, sy: e.clientY, f, pw: r.width, ph: r.height }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    setSelected(f.key)
  }
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    const dx = (e.clientX - d.sx) / d.pw
    const dy = (e.clientY - d.sy) / d.ph
    setFields((cur) => cur.map((f) => {
      if (f.key !== d.key) return f
      if (d.mode === 'move') {
        return { ...f, x: Math.min(Math.max(d.f.x + dx, 0), 1 - f.w), y: Math.min(Math.max(d.f.y + dy, 0), 1 - f.h) }
      }
      return { ...f, w: Math.min(Math.max(d.f.w + dx, 0.03), 1 - f.x), h: Math.min(Math.max(d.f.h + dy, 0.015), 1 - f.y) }
    }))
  }
  const endDrag = () => { window.setTimeout(() => { drag.current = null }, 0) }

  const sel = fields.find((f) => f.key === selected)
  const update = (key: string, patch: Partial<DraftField>) => setFields((cur) => cur.map((f) => (f.key === key ? { ...f, ...patch } : f)))
  const count = (k: string) => fields.filter((f) => f.recipient_key === k && f.type === 'SIGNATURE').length

  return (
    <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
      <aside className="space-y-4 lg:sticky lg:top-0 lg:self-start">
        <div className="space-y-2">
          <Label>Fields for</Label>
          <ul className="space-y-1">
            {signers.map((s) => (
              <li key={s.key}>
                <button type="button" onClick={() => setWho(s.key)} aria-pressed={who === s.key}
                  className={cn('flex w-full items-center gap-2 rounded-md border px-2 py-2 text-left text-sm', who === s.key ? 'border-primary bg-primary/5' : 'border-border')}>
                  <span className="size-3 shrink-0 rounded-full" style={{ background: colourOf(s.key) }} aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{s.name}</span>
                  {count(s.key) === 0 && <span className="text-xs text-risk">no signature</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-2">
          <Label>Field to place</Label>
          <div className="grid grid-cols-2 gap-1 lg:grid-cols-1">
            {TOOLS.map(({ type, Icon }) => (
              <button key={type} type="button" onClick={() => setTool(type)} aria-pressed={tool === type}
                className={cn('flex items-center gap-2 rounded-md border px-2 py-2 text-sm', tool === type ? 'border-primary bg-primary/5' : 'border-border')}>
                <Icon size={16} aria-hidden /> {FIELD_LABEL[type]}
              </button>
            ))}
          </div>
          <p className="text-xs text-text-muted">Click on a page to place it. Drag to move; drag the corner to resize.</p>
        </div>
        {sel && (
          <div className="space-y-2 rounded-md border border-border p-2">
            <p className="text-sm font-medium">{FIELD_LABEL[sel.type]} · page {sel.page}</p>
            {sel.type === 'TEXT' && (
              <Input value={sel.label} onChange={(e) => update(sel.key, { label: e.target.value })} placeholder="Label, e.g. Job title" className="h-9" aria-label="Field label" />
            )}
            {sel.type !== 'SIGNATURE' && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={sel.required} onChange={(e) => update(sel.key, { required: e.target.checked })} /> Required
              </label>
            )}
            <Button variant="ghost" size="sm" onClick={() => { setFields((cur) => cur.filter((f) => f.key !== sel.key)); setSelected(null) }}><Trash2 /> Remove</Button>
          </div>
        )}
      </aside>

      <div ref={box} className="min-w-0" onPointerMove={onMove} onPointerUp={endDrag}>
        <Document file={file} onLoadSuccess={({ numPages }) => setPages(numPages)} loading={<Loader2 className="animate-spin text-text-muted" />}>
          {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
            <div key={n} className="mb-4">
              <p className="mb-1 text-xs text-text-muted">Page {n} of {pages}</p>
              <div data-page={n} className="relative w-fit cursor-crosshair bg-white shadow-sm ring-1 ring-border" onClick={(e) => place(n, e)}>
                <Page pageNumber={n} width={width} renderAnnotationLayer={false} renderTextLayer={false} />
                {fields.filter((f) => f.page === n).map((f) => {
                  const person = signers.find((s) => s.key === f.recipient_key)
                  const c = colourOf(f.recipient_key)
                  return (
                    <div key={f.key} role="button" tabIndex={0} aria-label={`${FIELD_LABEL[f.type]} for ${person?.name}`}
                      onClick={(e) => { e.stopPropagation(); setSelected(f.key) }}
                      onKeyDown={(e) => { if (e.key === 'Delete' || e.key === 'Backspace') { setFields((cur) => cur.filter((x) => x.key !== f.key)); setSelected(null) } }}
                      onPointerDown={(e) => startDrag(e, f, 'move')}
                      style={{ left: `${f.x * 100}%`, top: `${f.y * 100}%`, width: `${f.w * 100}%`, height: `${f.h * 100}%`, borderColor: c, background: `${c}22` }}
                      className={cn('absolute flex cursor-move touch-none items-center overflow-hidden rounded-sm border-2 px-1 text-[10px] font-semibold', selected === f.key && 'ring-2 ring-offset-1')}>
                      <span className="truncate" style={{ color: c }}>{FIELD_LABEL[f.type]} · {person?.name}</span>
                      <span onPointerDown={(e) => startDrag(e, f, 'size')} className="absolute bottom-0 right-0 size-3 cursor-se-resize" style={{ background: c }} aria-hidden />
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </Document>
      </div>
    </div>
  )
}

/* ---- step 3: options and send ---- */

function SendStep(p: {
  title: string; setTitle: (s: string) => void; message: string; setMessage: (s: string) => void
  verify: VerifyMethod; setVerify: (v: VerifyMethod) => void; expiry: number; setExpiry: (n: number) => void
  warn: number; setWarn: (n: number) => void; remindEvery: number; setRemindEvery: (n: number) => void
  people: DraftRecipient[]; setPeople: React.Dispatch<React.SetStateAction<DraftRecipient[]>>; fields: DraftField[]; order: SigningOrder
}) {
  const verifyOpts: [VerifyMethod, string, string][] = [
    ['EMAIL_CODE', 'Emailed code', 'A one-time code is emailed to each person before the document opens (recommended)'],
    ['LINK', 'Link only', 'Anyone with the link can open it'],
    ['ACCESS_CODE', 'Access code', 'You give each person a code yourself, by phone or message'],
  ]
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-4">
        <div className="space-y-1">
          <Label htmlFor="esign-title">Title in the email</Label>
          <Input id="esign-title" value={p.title} onChange={(e) => p.setTitle(e.target.value)} maxLength={200} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="esign-msg">Personal message (optional)</Label>
          <Textarea id="esign-msg" value={p.message} onChange={(e) => p.setMessage(e.target.value)} rows={4} maxLength={2000} />
        </div>
        <div className="space-y-2">
          <Label>How people prove it is them</Label>
          <div className="space-y-1" role="radiogroup" aria-label="Verification">
            {verifyOpts.map(([v, l, h]) => (
              <button key={v} type="button" role="radio" aria-checked={p.verify === v} onClick={() => p.setVerify(v)}
                className={cn('w-full rounded-md border p-3 text-left', p.verify === v ? 'border-primary ring-2 ring-primary/30' : 'border-border')}>
                <span className="block text-sm font-medium">{l}</span>
                <span className="block text-xs text-text-muted">{h}</span>
              </button>
            ))}
          </div>
          {p.verify === 'ACCESS_CODE' && p.people.filter((x) => x.role !== 'CC').map((x) => (
            <Input key={x.key} value={x.access_code ?? ''} placeholder={`Access code for ${x.name}`} className="h-9" aria-label={`Access code for ${x.name}`}
              onChange={(e) => p.setPeople((cur) => cur.map((y) => (y.key === x.key ? { ...y, access_code: e.target.value } : y)))} />
          ))}
        </div>
      </div>
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <Label htmlFor="esign-exp">Expires after (days)</Label>
            <Input id="esign-exp" type="number" min={1} max={120} value={p.expiry} onChange={(e) => p.setExpiry(Math.min(120, Math.max(1, Number(e.target.value) || 14)))} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="esign-warn">Warn (days before)</Label>
            <Input id="esign-warn" type="number" min={0} max={Math.max(0, p.expiry - 1)} value={p.warn} onChange={(e) => p.setWarn(Math.max(0, Number(e.target.value) || 0))} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="esign-rem">Remind every (days, 0 = off)</Label>
            <Input id="esign-rem" type="number" min={0} max={30} value={p.remindEvery} onChange={(e) => p.setRemindEvery(Math.min(30, Math.max(0, Number(e.target.value) || 0)))} />
          </div>
        </div>
        <div className="rounded-md bg-surface-2 p-3 text-sm">
          <p className="font-medium">Summary</p>
          <ul className="mt-1 space-y-1 text-text-secondary">
            {[...p.people].sort((a, b) => a.order - b.order).map((x) => (
              <li key={x.key}>{p.order === 'SEQUENTIAL' ? `${x.order}. ` : ''}{x.name} · {ROLE_LABEL[x.role]}{x.role === 'SIGNER' ? ` · ${p.fields.filter((f) => f.recipient_key === x.key).length} fields` : ''}</li>
            ))}
          </ul>
          <p className="mt-2 text-text-muted">{p.order === 'SEQUENTIAL' ? 'One after another.' : 'Everyone at once.'} Expires after {p.expiry} days.</p>
        </div>
        <p className="text-xs text-text-muted">Viewers and CCs never hold anyone up. CCs get only the sealed copy at the end.</p>
      </div>
    </div>
  )
}
