import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { CheckCircle, FileCheck, Loader2, Lock, XCircle } from '@/components/icons'
import { signer } from '@/lib/api/esign'
import { sha256Hex } from '@/lib/esign'
import { formatDateTime } from '@/lib/format'
import type { SealCheck } from '@/types/esign'

/**
 * Public check: was this exact file sealed by 360IQ? The PDF is hashed in the
 * browser and only the hash is sent. The answer holds no names or titles.
 */
export default function VerifyPage() {
  const [hash, setHash] = useState('')
  const [fileName, setFileName] = useState<string | null>(null)
  const [result, setResult] = useState<SealCheck | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [drag, setDrag] = useState(false)

  useEffect(() => { document.title = 'Check a signed document' }, [])

  const check = async (h: string) => {
    setBusy(true); setErr(null); setResult(null)
    try { setResult(await signer.check(h)) } catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }
  const onFile = async (f?: File | null) => {
    if (!f) return
    setFileName(f.name)
    const h = await sha256Hex(await f.arrayBuffer())
    setHash(h)
    void check(h)
  }

  return (
    <div className="min-h-screen bg-surface-2 text-text-primary">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-2xl items-center gap-2 px-4 py-3 text-sm font-medium text-text-secondary"><Lock size={16} aria-hidden /> Check a signed document</div>
      </header>
      <main className="mx-auto max-w-2xl space-y-6 px-4 py-10">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold">Was this document sealed by 360IQ?</h1>
          <p className="text-text-secondary">Drop in the signed PDF. It is checked on this device: only its fingerprint (SHA-256) is sent, never the file.</p>
        </div>
        <label
          onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); void onFile(e.dataTransfer.files?.[0]) }}
          className={`flex min-h-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-6 text-center ${drag ? 'border-primary bg-primary/5' : 'border-border bg-surface'}`}
        >
          <FileCheck size={28} aria-hidden className="text-text-secondary" />
          <span className="font-medium">{fileName ?? 'Drop the PDF here, or choose it'}</span>
          <input type="file" accept="application/pdf" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
        <form className="flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); void check(hash) }}>
          <Input value={hash} onChange={(e) => setHash(e.target.value.trim())} placeholder="Or paste a SHA-256" className="h-11 font-mono text-xs" aria-label="SHA-256" />
          <Button type="submit" className="min-h-11" disabled={busy || hash.length !== 64}>{busy && <Loader2 className="animate-spin" />} Check</Button>
        </form>
        {err && <p role="alert" className="text-sm text-risk">{err}</p>}
        {result && (result.sealed ? (
          <div role="status" className="space-y-1 rounded-lg bg-positive-tint p-4 text-positive">
            <p className="flex items-center gap-2 font-semibold"><CheckCircle aria-hidden /> Sealed by 360IQ</p>
            <p className="text-sm text-text-primary">This exact file was sealed on {formatDateTime(result.completed_at)}. Reference <span className="font-mono">{result.reference}</span>.</p>
            {!result.seal_valid && <p className="text-sm text-caution">The seal could not be re-checked with the current key; ask the organisation that sent it.</p>}
          </div>
        ) : (
          <div role="status" className="space-y-1 rounded-lg bg-surface p-4 ring-1 ring-border">
            <p className="flex items-center gap-2 font-semibold text-text-primary"><XCircle aria-hidden /> Not a sealed file</p>
            <p className="text-sm text-text-secondary">No document sealed by 360IQ has this fingerprint. If it was changed in any way after sealing, even re-saved, it no longer matches.</p>
          </div>
        ))}
      </main>
    </div>
  )
}
