import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { SectionCard } from '@/components/shared/SectionCard'
import { Button } from '@/components/ui/button'
import { Bell, FileSignature } from '@/components/icons'
import { EnvelopeStatusBadge, RecipientStatusBadge } from './ESignStatus'
import { inbox, markRead, notifications } from '@/lib/api/esign'
import { ROLE_LABEL } from '@/lib/esign'
import { formatDate, formatDateTime } from '@/lib/format'
import type { ESignNotification, InboxItem } from '@/types/esign'

/** Requests waiting for the signed-in user, and news about requests they sent. */
export function ESignInbox() {
  const [items, setItems] = useState<InboxItem[]>([])
  const [news, setNews] = useState<ESignNotification[]>([])
  const [unread, setUnread] = useState(0)

  useEffect(() => {
    inbox().then(setItems).catch(() => setItems([]))
    notifications().then((r) => { setNews(r.items); setUnread(r.unread) }).catch(() => undefined)
  }, [])

  const waiting = items.filter((i) => ['SENT', 'VIEWED', 'EMAIL_FAILED'].includes(i.status) && ['SENT', 'VIEWED', 'PARTIALLY_SIGNED'].includes(i.envelope_status))
  return (
    <>
      <SectionCard title={<span className="flex items-center gap-2"><FileSignature size={18} /> Requests for you {waiting.length > 0 && <span className="rounded-pill bg-surface-2 px-1.5 font-mono text-xs">{waiting.length}</span>}</span>}>
        {items.length === 0 ? <p className="text-sm text-text-muted">Nothing to sign.</p> : (
          <ul className="divide-y divide-line">
            {items.slice(0, 20).map((i) => {
              const actionable = waiting.includes(i)
              return (
                <li key={i.recipient_id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{i.title}</p>
                    <p className="text-xs text-text-muted">From {i.sender_name} · {ROLE_LABEL[i.role]}{i.expires_at && actionable ? ` · by ${formatDate(i.expires_at)}` : ''}</p>
                  </div>
                  {actionable ? <RecipientStatusBadge status={i.status} /> : <EnvelopeStatusBadge status={i.envelope_status} />}
                  <Button asChild size="sm" variant={actionable ? 'default' : 'secondary'}>
                    <Link to={`/admin/esign/sign/${i.envelope_id}/${i.recipient_id}`}>{actionable ? (i.role === 'APPROVER' ? 'Review' : i.role === 'VIEWER' ? 'View' : 'Sign') : 'Open'}</Link>
                  </Button>
                </li>
              )
            })}
          </ul>
        )}
      </SectionCard>
      {news.length > 0 && (
        <SectionCard
          title={<span className="flex items-center gap-2"><Bell size={18} /> Signing activity {unread > 0 && <span className="rounded-pill bg-caution-tint px-1.5 font-mono text-xs text-caution">{unread} new</span>}</span>}
          actions={unread > 0 ? <Button size="sm" variant="ghost" onClick={() => markRead().then(() => { setUnread(0); setNews((n) => n.map((x) => ({ ...x, read_at: x.read_at ?? new Date().toISOString() }))) })}>Mark all read</Button> : undefined}
        >
          <ul className="space-y-2">
            {news.slice(0, 15).map((n) => (
              <li key={n.id} className={n.read_at ? 'text-text-secondary' : 'font-medium text-text-primary'}>
                <Link to={`/admin/documents/${n.document_id}?signing=${n.envelope_id}`} className="text-sm hover:underline" onClick={() => { if (!n.read_at) void markRead(n.id) }}>{n.text}</Link>
                <span className="ml-2 text-xs text-text-muted">{formatDateTime(n.created_at)}</span>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}
    </>
  )
}
