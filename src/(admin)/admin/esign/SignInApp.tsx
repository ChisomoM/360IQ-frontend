import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Loader2 } from '@/components/icons'
import { SigningExperience } from '@/components/esign/SigningExperience'
import { appSession } from '@/lib/api/esign'

/** A signed-in user signs their own request inside 360IQ: their login is the verification. */
export default function SignInApp() {
  const { envelopeId = '', recipientId = '' } = useParams()
  const [creds, setCreds] = useState<{ token: string; session: string } | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const start = useCallback(async () => {
    setErr(null)
    try { setCreds(await appSession(envelopeId, recipientId)) } catch (e) { setErr((e as Error).message) }
  }, [envelopeId, recipientId])

  useEffect(() => { void start() }, [start])

  return (
    <div className="space-y-3">
      <Link to="/admin/signatures" className="inline-flex min-h-11 items-center gap-1 text-sm text-text-secondary hover:text-text-primary">
        <ArrowLeft size={16} /> My signatures
      </Link>
      {err ? <p role="alert" className="text-sm text-risk">{err}</p>
        : !creds ? <Loader2 className="animate-spin text-text-muted" aria-label="Loading" />
        : <div className="-mx-4 rounded-lg bg-surface-2"><SigningExperience creds={creds} onSessionLost={start} /></div>}
    </div>
  )
}
