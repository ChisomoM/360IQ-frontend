import type { DraftField, DraftRecipient, EnvelopeStatus, FieldType, RecipientRole, RecipientStatus, VerifyMethod } from '@/types/esign'
import type { Tone } from '@/lib/status'

/** Status is always a word and an icon (design system 7.4). Icon names are from '@/components/icons'. */
export type StatusIcon = 'draft' | 'send' | 'eye' | 'pen' | 'check' | 'decline' | 'expired' | 'cancel' | 'wait' | 'mailx' | 'copy'

export const ENVELOPE_STATUS: Record<EnvelopeStatus, { label: string; tone: Tone; icon: StatusIcon }> = {
  DRAFT: { label: 'Draft', tone: 'neutral', icon: 'draft' },
  SENT: { label: 'Sent', tone: 'caution', icon: 'send' },
  VIEWED: { label: 'Viewed', tone: 'caution', icon: 'eye' },
  PARTIALLY_SIGNED: { label: 'Partially signed', tone: 'caution', icon: 'pen' },
  COMPLETED: { label: 'Completed', tone: 'positive', icon: 'check' },
  DECLINED: { label: 'Declined', tone: 'risk', icon: 'decline' },
  EXPIRED: { label: 'Expired', tone: 'neutral', icon: 'expired' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral', icon: 'cancel' },
}

export const RECIPIENT_STATUS: Record<RecipientStatus, { label: string; tone: Tone; icon: StatusIcon }> = {
  WAITING: { label: 'Waiting', tone: 'neutral', icon: 'wait' },
  SENT: { label: 'Sent', tone: 'caution', icon: 'send' },
  EMAIL_FAILED: { label: 'Email failed', tone: 'risk', icon: 'mailx' },
  VIEWED: { label: 'Viewed', tone: 'caution', icon: 'eye' },
  SIGNED: { label: 'Signed', tone: 'positive', icon: 'check' },
  APPROVED: { label: 'Approved', tone: 'positive', icon: 'check' },
  DECLINED: { label: 'Declined', tone: 'risk', icon: 'decline' },
  REJECTED: { label: 'Rejected', tone: 'risk', icon: 'decline' },
  COPIED: { label: 'Copy sent', tone: 'positive', icon: 'copy' },
}

export const ROLE_LABEL: Record<RecipientRole, string> = { SIGNER: 'Signer', APPROVER: 'Approver', VIEWER: 'Viewer', CC: 'CC' }
export const ROLE_HINT: Record<RecipientRole, string> = {
  SIGNER: 'Signs the document',
  APPROVER: 'Approves or rejects with a reason',
  VIEWER: 'Can open it; takes no action',
  CC: 'Gets the signed copy at the end',
}

export const FIELD_LABEL: Record<FieldType, string> = {
  SIGNATURE: 'Signature', INITIALS: 'Initials', DATE: 'Date signed', NAME: 'Name', TEXT: 'Text',
}

/** Default size of a new field, as fractions of the page. */
export const FIELD_SIZE: Record<FieldType, { w: number; h: number }> = {
  SIGNATURE: { w: 0.26, h: 0.06 },
  INITIALS: { w: 0.1, h: 0.05 },
  DATE: { w: 0.18, h: 0.03 },
  NAME: { w: 0.26, h: 0.03 },
  TEXT: { w: 0.3, h: 0.03 },
}

/** Six colours that tell recipients apart on the page (paired with names, never colour alone). */
export const PERSON_COLOURS = ['#2563eb', '#b45309', '#7c3aed', '#047857', '#be123c', '#0e7490']

export const NOT_PDF = 'Only PDF documents can be sent for signature. Save it as PDF and upload it as a new version.'

export function isPdfName(name?: string, type?: string): boolean {
  return (name ?? '').toLowerCase().endsWith('.pdf') || (type ?? '').toLowerCase().includes('pdf')
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Signature fonts for typed signatures (loaded in index.html; fall back to cursive). */
export const SIGNATURE_FONTS = [
  { id: 'caveat', label: 'Handwritten', css: '"Caveat", "Segoe Script", cursive' },
  { id: 'dancing', label: 'Flowing', css: '"Dancing Script", "Brush Script MT", cursive' },
  { id: 'serif', label: 'Classic', css: 'Georgia, "Times New Roman", serif' },
]

/** Draws text as a crisp PNG at the device pixel ratio, sized to the text. */
export function typedSignature(text: string, fontCss: string, italic = false, cssHeight = 80): string {
  const dpr = Math.max(2, Math.min(window.devicePixelRatio || 1, 4))
  const probe = document.createElement('canvas').getContext('2d')
  if (!probe) return ''
  const font = `${italic ? 'italic ' : ''}${Math.round(cssHeight * 0.6)}px ${fontCss}`
  probe.font = font
  const w = Math.ceil(probe.measureText(text).width + cssHeight * 0.4)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, w * dpr)
  canvas.height = cssHeight * dpr
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''
  ctx.scale(dpr, dpr)
  ctx.font = font
  ctx.fillStyle = '#111827'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, cssHeight * 0.2, cssHeight / 2)
  return canvas.toDataURL('image/png')
}

/** Initials from a name: "Ann Mwila Banda" -> "AMB". */
export function initialsOf(name: string): string {
  return name.split(/\s+/).filter(Boolean).map((p) => p[0]!.toUpperCase()).join('').slice(0, 4)
}

/** Reads an uploaded image, removes a light background and returns a PNG data URL, at most 1600 px wide. */
export async function imageToPng(file: File): Promise<string> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Choose a PNG, JPG or WebP image.')
  if (file.size > 5 * 1024 * 1024) throw new Error('The image is larger than 5 MB.')
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = () => reject(new Error('The image could not be read.'))
      i.src = url
    })
    const scale = Math.min(1, 1600 / img.width)
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(img.width * scale))
    c.height = Math.max(1, Math.round(img.height * scale))
    const ctx = c.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('The image could not be read.')
    ctx.drawImage(img, 0, 0, c.width, c.height)
    const data = ctx.getImageData(0, 0, c.width, c.height)
    for (let i = 0; i < data.data.length; i += 4) {
      const [r, g, b] = [data.data[i], data.data[i + 1], data.data[i + 2]]
      if (r > 225 && g > 225 && b > 225) data.data[i + 3] = 0 // paper becomes transparent
    }
    ctx.putImageData(data, 0, 0)
    return c.toDataURL('image/png')
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Hex SHA-256 of a file, computed in the browser: the file is never uploaded. */
export async function sha256Hex(buf: ArrayBuffer): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', buf)
  return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Required fields first in reading order: page, then top to bottom, then left to right. */
export function readingOrder<T extends { page: number; x: number; y: number }>(fields: T[]): T[] {
  return [...fields].sort((a, b) => a.page - b.page || a.y - b.y || a.x - b.x)
}

/** Validation shared by the steps; returns a message or null. */
export function checkPeople(people: DraftRecipient[], verify: VerifyMethod): string | null {
  if (people.length === 0) return 'Add at least one person.'
  if (!people.some((p) => p.role === 'SIGNER' || p.role === 'APPROVER')) return 'Add at least one signer or approver.'
  for (const p of people) {
    if (!p.name.trim()) return 'Each person needs a name.'
    if (!p.contact_id && !EMAIL_RE.test(p.email.trim())) return `${p.name || 'Someone'} needs a valid email address.`
    if (verify === 'ACCESS_CODE' && p.role !== 'CC' && (p.access_code ?? '').trim().length < 4) return `Set an access code of at least 4 characters for ${p.name}.`
  }
  const seen = new Set<string>()
  for (const p of people) {
    const k = `${p.role}|${p.email.trim().toLowerCase()}|${p.contact_id ?? ''}`
    if (seen.has(k)) return `${p.name} is added twice with the same role.`
    seen.add(k)
  }
  return null
}

export function checkFields(people: DraftRecipient[], fields: DraftField[]): string | null {
  for (const p of people.filter((x) => x.role === 'SIGNER')) {
    if (!fields.some((f) => f.recipient_key === p.key && f.type === 'SIGNATURE')) return `Place at least one signature field for ${p.name}.`
  }
  return null
}

