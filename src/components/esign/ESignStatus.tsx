import { CheckCircle, Clock, Eye, FileText, Hourglass, Mail, PenLine, Send, XCircle, AlertTriangle, Copy } from '@/components/icons'
import { cn } from '@/lib/utils'
import type { Tone } from '@/lib/status'
import type { ReactNode } from 'react'
import { ENVELOPE_STATUS, RECIPIENT_STATUS, type StatusIcon } from '@/lib/esign'
import type { EnvelopeStatus, RecipientStatus } from '@/types/esign'

const ICONS: Record<StatusIcon, typeof Clock> = {
  draft: FileText, send: Send, eye: Eye, pen: PenLine, check: CheckCircle, decline: AlertTriangle,
  expired: Hourglass, cancel: XCircle, wait: Clock, mailx: Mail, copy: Copy,
}

const TONE: Record<Tone, string> = {
  neutral: 'bg-surface-2 text-text-secondary',
  signal: 'bg-signal-tint text-signal-text',
  risk: 'bg-risk-tint text-risk',
  caution: 'bg-caution-tint text-caution',
  positive: 'bg-positive-tint text-positive',
}

/** The shared badge look (Badge), with an icon for every status, neutral ones too. */
function Badge({ tone, className, children }: { tone: Tone; className?: string; children: ReactNode }) {
  return (
    <span className={cn('inline-flex h-[1.572rem] items-center gap-1 whitespace-nowrap rounded-pill pl-2 pr-2.5 text-xs font-semibold', TONE[tone], className)}>
      {children}
    </span>
  )
}

/** Envelope status: word and icon. */
export function EnvelopeStatusBadge({ status, sealing, className }: { status: EnvelopeStatus; sealing?: boolean; className?: string }) {
  if (sealing) {
    const Icon = ICONS.pen
    return <Badge tone="caution" className={className}><Icon size={14} aria-hidden />Sealing</Badge>
  }
  const s = ENVELOPE_STATUS[status] ?? ENVELOPE_STATUS.DRAFT
  const Icon = ICONS[s.icon]
  return <Badge tone={s.tone} className={className}><Icon size={14} aria-hidden />{s.label}</Badge>
}

/** Recipient status: word and icon. */
export function RecipientStatusBadge({ status, className }: { status: RecipientStatus; className?: string }) {
  const s = RECIPIENT_STATUS[status] ?? RECIPIENT_STATUS.WAITING
  const Icon = ICONS[s.icon]
  return <Badge tone={s.tone} className={className}><Icon size={14} aria-hidden />{s.label}</Badge>
}
