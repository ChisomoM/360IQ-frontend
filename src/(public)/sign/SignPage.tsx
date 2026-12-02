import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Loader2, Lock, Mail, ShieldCheck, Hourglass, XCircle, AlertTriangle } from '@/components/icons'
import { SigningExperience, PrivacyDialog } from '@/components/esign/SigningExperience'
import { signer, SignError } from '@/lib/api/esign'
import { ROLE_LABEL } from '@/lib/esign'
import { formatDate, formatDateTime } from '@/lib/format'
import type { OpenState } from '@/types/esign'

const KEY = 'esign.link'

/**
 * Reads the token from the link's #fragment (never sent to any server), keeps it
 * for this tab only, and removes it from the address bar and history.
 */
function takeToken(): string | null {
  const h = window.location.hash.replace(/^#/, '')
  if (h && /^[A-Za-z0-9_-]{40,64}$/.test(h)) {
    try { sessionStorage.setItem(KEY, h); sessionStorage.removeItem(`${KEY}.session`) } catch { /* private mode */ }
    window.history.replaceState(null, '', window.location.pathname)
    return h
  }
  try { return sessionStorage.getItem(KEY) } catch { return null }
}

function readSession(): string | null {
  try { return sessionStorage.getItem(`${KEY}.session`) } catch { return null }
}
function writeSession(s: string | null) {
  try { if (s) sessionStorage.setItem(`${KEY}.session`, s); else sessionStorage.removeItem(`${KEY}.session`) } catch { /* ignore */ }
}

/** The public signing page. Neutral and calm: nothing from the organisation but the document. */
export default function SignPage() {
  const [token] = useState<string | null>(() => takeToken())
  const [session, setSession] = useState<string | null>(() => readSession())
  const [state, setState] = useState<OpenState | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [privacy, setPrivacy] = useState(false)

  useEffect(() => {
    document.title = 'Sign a document'
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    const ref = document.createElement('meta')
    ref.name = 'referrer'
    ref.content = 'no-referrer'
    document.head.appendChild(ref)
    return () => { meta.remove(); ref.remove() }
  }, [])

  const open = useCallback(async () => {
    if (!token) return
    try {
      setState(await signer.open(token))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'This link does not work.')
    }
  }, [token])

  useEffect(() => { void open() }, [open])

  const lost = useCallback(() => { writeSession(null); setSession(null); void open() }, [open])

  return (
    <div className="min-h-screen bg-surface-2 text-text-primary">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <span className="flex items-center gap-2 text-sm font-medium text-text-secondary">
            <Lock size={16} aria-hidden /> Secure signing
          </span>
          {state && <span className="truncate text-xs text-text-muted">For {state.recipient_name}</span>}
        </div>
      </header>

      <main>
        {!token ? (
          <Centered icon={<AlertTriangle size={40} className="text-text-secondary" />} title="Open the link from your email"
            text="This page needs the personal link from the email you received. Open that email and tap the button again." />
        ) : error ? (
          <Centered icon={<AlertTriangle size={40} className="text-text-secondary" />} title="This link does not work" text={error} />
        ) : !state ? (
          <div className="flex min-h-[60vh] items-center justify-center"><Loader2 className="animate-spin text-text-muted" aria-label="Loading" /></div>
        ) : state.state === 'CLOSED' ? (
          <Closed s={state} />
        ) : state.state === 'LOCKED' ? (
          <Centered icon={<Lock size={40} className="text-text-secondary" />} title="Locked for now"
            text={`There were too many wrong codes. For your security, try again after ${formatDateTime(state.locked_until)}.`} />
        ) : session ? (
          <SigningExperience creds={{ token, session }} onSessionLost={lost} />
        ) : (
          <Verify s={state} token={token} onVerified={(s) => { writeSession(s); setSession(s) }} onLocked={open} />
        )}
      </main>

      <footer className="mx-auto max-w-3xl px-4 py-8 text-center text-xs text-text-muted">
        <button type="button" className="underline" onClick={() => setPrivacy(true)}>Privacy notice</button>
        <span className="mx-2">·</span>
        <Link to="/sign/verify" className="underline">Check a signed document</Link>
      </footer>
      <PrivacyDialog open={privacy} onClose={() => setPrivacy(false)} text={state?.privacy_text ?? 'Your name, email address, IP address and device details are used to send you this document, to check it is you, and to keep a record of the signing.'} />
    </div>
  )
}

function Centered({ icon, title, text, children }: { icon: React.ReactNode; title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-md space-y-3 px-4 py-16 text-center">
      <div className="flex justify-center">{icon}</div>
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="text-text-secondary">{text}</p>
      {children}
    </div>
  )
}

function Closed({ s }: { s: OpenState }) {
  const map = {
    CANCELLED: { icon: <XCircle size={40} className="text-text-secondary" />, title: 'This request was cancelled', text: `${s.sender_name} cancelled the request to sign “${s.title}”. You do not need to do anything.` },
    EXPIRED: { icon: <Hourglass size={40} className="text-text-secondary" />, title: 'This request has expired', text: `Contact ${s.sender_name} if “${s.title}” still needs your signature.` },
    DECLINED: { icon: <XCircle size={40} className="text-text-secondary" />, title: 'This request was withdrawn', text: `Someone declined “${s.title}”, so the request stopped. You do not need to do anything.` },
  }
  const m = map[s.closed_reason ?? 'CANCELLED']
  return <Centered icon={m.icon} title={m.title} text={m.text} />
}

/** Verification. Nothing happens on page load: a code is sent only on a tap, so mail scanners do no harm. */
function Verify({ s, token, onVerified, onLocked }: { s: OpenState; token: string; onVerified: (session: string) => void; onLocked: () => void }) {
  const [sent, setSent] = useState(s.code_sent)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const send = async () => {
    setBusy(true); setErr(null); setMsg(null)
    try {
      await signer.sendCode(token)
      setSent(true)
      setMsg(`We sent a code to ${s.email_hint}. It works for 10 minutes.`)
    } catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }
  const verify = async (e?: React.FormEvent) => {
    e?.preventDefault()
    setBusy(true); setErr(null)
    try {
      const r = await signer.verify(token, code)
      onVerified(r.session)
    } catch (ex) {
      if (ex instanceof SignError && ex.status === 423) { onLocked(); return }
      setErr((ex as Error).message)
    } finally { setBusy(false) }
  }

  const what = s.role === 'SIGNER' ? 'sign' : s.role === 'APPROVER' ? 'approve' : 'view'
  return (
    <div className="mx-auto max-w-md space-y-6 px-4 py-10">
      <div className="space-y-1">
        <p className="text-sm text-text-secondary">{s.sender_name}{s.organisation ? ` at ${s.organisation}` : ''} asks you to {what}</p>
        <h1 className="text-2xl font-semibold">{s.title}</h1>
        <p className="text-sm text-text-muted">
          {ROLE_LABEL[s.role]}{s.expires_at && !s.completed ? ` · respond by ${formatDate(s.expires_at)}` : ''}
          {s.completed ? ' · completed: verify to download the signed copy' : ''}
        </p>
      </div>

      <div className="space-y-4 rounded-lg border border-border bg-surface p-5">
        {s.verify_method === 'LINK' && (
          <>
            <p className="flex items-start gap-2 text-sm text-text-secondary"><ShieldCheck className="mt-0.5 shrink-0" aria-hidden /> This link is personal to you. Do not forward it.</p>
            <Button size="lg" className="min-h-12 w-full" onClick={() => verify()} disabled={busy}>
              {busy && <Loader2 className="animate-spin" />} Review document
            </Button>
          </>
        )}

        {s.verify_method === 'EMAIL_CODE' && (
          <>
            <p className="flex items-start gap-2 text-sm text-text-secondary">
              <Mail className="mt-0.5 shrink-0" aria-hidden /> To check it is you, we will email a 6-digit code to {s.email_hint}.
            </p>
            {!sent ? (
              <Button size="lg" className="min-h-12 w-full" onClick={send} disabled={busy}>
                {busy && <Loader2 className="animate-spin" />} Send me a code
              </Button>
            ) : (
              <form onSubmit={verify} className="space-y-3">
                <label className="block text-sm font-medium" htmlFor="code">Code from the email</label>
                <Input id="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={6}
                  value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  className="h-14 text-center font-mono text-2xl tracking-[0.4em]" autoFocus />
                <Button type="submit" size="lg" className="min-h-12 w-full" disabled={busy || code.length !== 6}>
                  {busy && <Loader2 className="animate-spin" />} Continue
                </Button>
                <Button type="button" variant="ghost" className="min-h-11 w-full" onClick={send} disabled={busy}>Send a new code</Button>
              </form>
            )}
          </>
        )}

        {s.verify_method === 'ACCESS_CODE' && (
          <form onSubmit={verify} className="space-y-3">
            <p className="text-sm text-text-secondary">Enter the access code {s.sender_name} gave you separately.</p>
            <label className="sr-only" htmlFor="access">Access code</label>
            <Input id="access" value={code} onChange={(e) => setCode(e.target.value)} className="h-12 text-base" autoComplete="off" autoFocus />
            <Button type="submit" size="lg" className="min-h-12 w-full" disabled={busy || code.trim().length < 4}>
              {busy && <Loader2 className="animate-spin" />} Continue
            </Button>
          </form>
        )}
        {msg && <p role="status" className="text-sm text-text-secondary">{msg}</p>}
        {err && <p role="alert" className="text-sm text-risk">{err}</p>}
      </div>
    </div>
  )
}
