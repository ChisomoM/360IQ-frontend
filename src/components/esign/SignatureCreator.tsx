import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Eraser, Upload, PenLine, Type } from '@/components/icons'
import { SIGNATURE_FONTS, imageToPng, typedSignature } from '@/lib/esign'
import { cn } from '@/lib/utils'

export type SignatureMethod = 'DRAW' | 'TYPE' | 'UPLOAD'
export interface CreatedSignature { method: SignatureMethod; dataUrl: string }

const FONT_LINK = 'https://fonts.googleapis.com/css2?family=Caveat:wght@500&family=Dancing+Script:wght@500&display=swap'

/** Loads the handwriting fonts once, only on the page that needs them. */
function useSignatureFonts() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (!document.querySelector(`link[href="${FONT_LINK}"]`)) {
      const l = document.createElement('link')
      l.rel = 'stylesheet'
      l.href = FONT_LINK
      document.head.appendChild(l)
    }
    let alive = true
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts
    if (!fonts) { setReady(true); return }
    Promise.all([fonts.load('48px "Caveat"'), fonts.load('48px "Dancing Script"')])
      .catch(() => undefined)
      .finally(() => { if (alive) setReady(true) })
    return () => { alive = false }
  }, [])
  return ready
}

/** A drawing pad whose canvas has device-pixel-ratio resolution, so the stamped signature is sharp. */
function DrawPad({ onChange, height = 160 }: { onChange: (dataUrl: string | null) => void; height?: number }) {
  const wrap = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const last = useRef<{ x: number; y: number } | null>(null)
  const [empty, setEmpty] = useState(true)

  const setup = useCallback(() => {
    const c = canvas.current
    const w = wrap.current
    if (!c || !w) return
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 4))
    const cssW = w.clientWidth
    c.width = Math.round(cssW * dpr)
    c.height = Math.round(height * dpr)
    c.style.width = `${cssW}px`
    c.style.height = `${height}px`
    const ctx = c.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#111827'
    ctx.lineWidth = 2.4
    setEmpty(true)
    onChange(null)
  }, [height, onChange])

  useEffect(() => {
    setup()
    const ro = new ResizeObserver(() => setup())
    if (wrap.current) ro.observe(wrap.current)
    return () => ro.disconnect()
  }, [setup])

  const pos = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const down = (e: React.PointerEvent) => {
    e.preventDefault()
    canvas.current?.setPointerCapture(e.pointerId)
    drawing.current = true
    last.current = pos(e)
  }
  const move = (e: React.PointerEvent) => {
    if (!drawing.current || !last.current) return
    const ctx = canvas.current?.getContext('2d')
    if (!ctx) return
    const p = pos(e)
    ctx.beginPath()
    ctx.moveTo(last.current.x, last.current.y)
    ctx.lineTo(p.x, p.y)
    ctx.stroke()
    last.current = p
    if (empty) setEmpty(false)
  }
  const up = () => {
    if (!drawing.current) return
    drawing.current = false
    last.current = null
    if (!empty && canvas.current) onChange(trimmed(canvas.current))
  }

  return (
    <div className="space-y-2">
      <div ref={wrap} className="relative w-full overflow-hidden rounded-md border border-border bg-white">
        <canvas
          ref={canvas}
          aria-label="Draw your signature here"
          className="block cursor-crosshair touch-none"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onPointerLeave={up}
        />
        {empty && (
          <span className="pointer-events-none absolute inset-x-0 bottom-6 mx-6 border-t border-dashed border-border pt-1 text-center text-xs text-text-muted">
            Sign above this line
          </span>
        )}
      </div>
      <Button type="button" variant="ghost" size="sm" onClick={setup} disabled={empty} className="min-h-11">
        <Eraser /> Clear
      </Button>
    </div>
  )
}

/** Crops transparent margins, keeping full resolution. */
function trimmed(c: HTMLCanvasElement): string {
  const ctx = c.getContext('2d', { willReadFrequently: true })
  if (!ctx) return c.toDataURL('image/png')
  const { width, height } = c
  const d = ctx.getImageData(0, 0, width, height).data
  let top = height, left = width, right = -1, bottom = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (d[(y * width + x) * 4 + 3] !== 0) {
        if (y < top) top = y
        if (y > bottom) bottom = y
        if (x < left) left = x
        if (x > right) right = x
      }
    }
  }
  if (right < 0) return c.toDataURL('image/png')
  const pad = 8
  left = Math.max(0, left - pad); top = Math.max(0, top - pad)
  right = Math.min(width - 1, right + pad); bottom = Math.min(height - 1, bottom + pad)
  const out = document.createElement('canvas')
  out.width = right - left + 1
  out.height = bottom - top + 1
  out.getContext('2d')?.drawImage(c, left, top, out.width, out.height, 0, 0, out.width, out.height)
  return out.toDataURL('image/png')
}

/**
 * Create a signature by drawing, typing with a font choice, or uploading an image.
 * Calls onChange with the PNG, or null while there is none.
 */
export function SignatureCreator({ name, onChange, label = 'signature' }: {
  name: string
  onChange: (s: CreatedSignature | null) => void
  label?: string
}) {
  const fontsReady = useSignatureFonts()
  const [method, setMethod] = useState<SignatureMethod>('DRAW')
  const [typed, setTyped] = useState(name)
  const [font, setFont] = useState(SIGNATURE_FONTS[0].id)
  const [uploaded, setUploaded] = useState<string | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)

  const onDraw = useCallback((d: string | null) => onChange(d ? { method: 'DRAW', dataUrl: d } : null), [onChange])

  useEffect(() => {
    if (method === 'TYPE') {
      const f = SIGNATURE_FONTS.find((x) => x.id === font)!
      onChange(typed.trim() && fontsReady ? { method: 'TYPE', dataUrl: typedSignature(typed.trim(), f.css) } : null)
    } else if (method === 'UPLOAD') {
      onChange(uploaded ? { method: 'UPLOAD', dataUrl: uploaded } : null)
    }
  }, [method, typed, font, uploaded, fontsReady, onChange])

  const tabs: { id: SignatureMethod; label: string; Icon: typeof PenLine }[] = [
    { id: 'DRAW', label: 'Draw', Icon: PenLine },
    { id: 'TYPE', label: 'Type', Icon: Type },
    { id: 'UPLOAD', label: 'Upload', Icon: Upload },
  ]

  return (
    <div className="space-y-3">
      <div role="tablist" aria-label={`How to create your ${label}`} className="grid grid-cols-3 gap-1 rounded-md bg-surface-2 p-1">
        {tabs.map(({ id, label: l, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={method === id}
            onClick={() => { setMethod(id); if (id === 'DRAW') onChange(null) }}
            className={cn('flex min-h-11 items-center justify-center gap-1.5 rounded text-sm font-medium',
              method === id ? 'bg-surface text-text-primary shadow-sm' : 'text-text-secondary')}
          >
            <Icon size={16} aria-hidden /> {l}
          </button>
        ))}
      </div>

      {method === 'DRAW' && <DrawPad onChange={onDraw} height={label === 'initials' ? 120 : 160} />}

      {method === 'TYPE' && (
        <div className="space-y-3">
          <Input value={typed} onChange={(e) => setTyped(e.target.value)} aria-label={`Type your ${label}`} className="h-11 text-base" maxLength={80} />
          <div className="grid gap-2" role="radiogroup" aria-label="Style">
            {SIGNATURE_FONTS.map((f) => (
              <button
                key={f.id}
                type="button"
                role="radio"
                aria-checked={font === f.id}
                onClick={() => setFont(f.id)}
                className={cn('flex min-h-14 items-center justify-between rounded-md border bg-white px-3 text-left',
                  font === f.id ? 'border-primary ring-2 ring-primary/30' : 'border-border')}
              >
                <span style={{ fontFamily: f.css, fontSize: 28, color: '#111827' }} className="truncate">{typed || name}</span>
                <span className="ml-3 shrink-0 text-xs text-text-muted">{f.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {method === 'UPLOAD' && (
        <div className="space-y-2">
          <label className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed border-border bg-surface-2 p-4 text-center text-sm text-text-secondary">
            <Upload size={20} aria-hidden />
            <span>Choose a photo or scan of your {label}</span>
            <span className="text-xs text-text-muted">PNG, JPG or WebP, up to 5 MB</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={async (e) => {
                const f = e.target.files?.[0]
                setUploadError(null)
                if (!f) return
                try { setUploaded(await imageToPng(f)) } catch (err) { setUploadError((err as Error).message); setUploaded(null) }
              }}
            />
          </label>
          {uploadError && <p role="alert" className="text-sm text-risk">{uploadError}</p>}
          {uploaded && <img src={uploaded} alt={`Your uploaded ${label}`} className="max-h-28 rounded border border-border bg-white p-2" />}
        </div>
      )}
    </div>
  )
}
