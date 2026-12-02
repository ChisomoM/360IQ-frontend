import { fetchData, fetchFileBuffer, file } from './crud'
import { BACKEND_URL } from './config'
import type {
  Envelope, EnvelopeInput, ESignNotification, InboxItem, OpenState, Person, SealCheck, SigningView,
} from '@/types/esign'

/* ---- the sender (signed in) ---- */

export const searchPeople = async (q: string): Promise<Person[]> => {
  const res = await fetchData('ESIGN_PEOPLE', 'GET', {}, null, { q })
  return Array.isArray(res) ? res : []
}

export const contractSigners = async (contractId: string): Promise<Person[]> => {
  const res = await fetchData('ESIGN_CONTRACT_SIGNERS', 'GET', {}, null, { contract_id: contractId })
  return Array.isArray(res) ? res : []
}

export const listEnvelopes = async (by: { documentId?: string; contractId?: string }): Promise<Envelope[]> => {
  const query: Record<string, string> = by.contractId ? { contract_id: by.contractId } : { document_id: by.documentId ?? '' }
  const res = await fetchData('ESIGN_ENVELOPES', 'GET', {}, null, query)
  return Array.isArray(res) ? res : []
}

export const getEnvelope = (id: string): Promise<Envelope> => fetchData('ESIGN_ENVELOPE', 'GET', { id })
export const createEnvelope = (body: EnvelopeInput): Promise<Envelope> => fetchData('ESIGN_ENVELOPES', 'POST', {}, body)
export const updateEnvelope = (id: string, body: EnvelopeInput): Promise<Envelope> => fetchData('ESIGN_ENVELOPE', 'PUT', { id }, body)
export const deleteDraft = (id: string): Promise<void> => fetchData('ESIGN_ENVELOPE', 'DELETE', { id })
export const sendEnvelope = (id: string): Promise<Envelope> => fetchData('ESIGN_SEND', 'POST', { id }, {})
export const remind = (id: string, recipientId?: string): Promise<Envelope> =>
  fetchData('ESIGN_REMIND', 'POST', { id }, recipientId ? { recipient_id: recipientId } : {})
export const cancelEnvelope = (id: string, reason: string): Promise<Envelope> => fetchData('ESIGN_CANCEL', 'POST', { id }, { reason })
export const restartEnvelope = (id: string): Promise<Envelope> => fetchData('ESIGN_RESTART', 'POST', { id }, {})
export const resendLink = (id: string, rid: string): Promise<Envelope> => fetchData('ESIGN_RESEND', 'POST', { id, rid }, {})
export const replaceEmail = (id: string, rid: string, email: string, name: string): Promise<Envelope> =>
  fetchData('ESIGN_REPLACE', 'POST', { id, rid }, { email, name })
export const downloadAudit = (id: string, format: 'json' | 'pdf') => file('ESIGN_AUDIT', { id }, { format })
export const downloadSigned = (id: string) => file('ESIGN_FILE', { id })

export const inbox = async (): Promise<InboxItem[]> => {
  const res = await fetchData('ESIGN_INBOX', 'GET')
  return Array.isArray(res) ? res : []
}

export const appSession = (id: string, rid: string): Promise<{ token: string; session: string }> =>
  fetchData('ESIGN_APP_SESSION', 'POST', { id, rid }, {})

export const notifications = async (unread = false): Promise<{ items: ESignNotification[]; unread: number }> => {
  const res = await fetchData('ESIGN_NOTIFICATIONS', 'GET', {}, null, unread ? { unread: '1' } : {})
  return { items: Array.isArray(res?.items) ? res.items : [], unread: typeof res?.unread === 'number' ? res.unread : 0 }
}

export const markRead = (id?: string): Promise<void> => fetchData('ESIGN_NOTIFICATIONS_READ', 'POST', {}, id ? { id } : {})

/** The document's current file, for placing fields. */
export const documentPdf = async (documentId: string): Promise<ArrayBuffer> => {
  const { buffer, contentType } = await fetchFileBuffer('DOCUMENT_DOWNLOAD', { id: documentId })
  if (!contentType.includes('pdf')) throw new Error('NOT_PDF')
  return buffer
}

/* ---- the signer (public) ----
 * The link token and the session travel only in POST bodies, never in a URL. */

export class SignError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function publicPost(path: string, body: Record<string, unknown>): Promise<Response> {
  const res = await fetch(`${BACKEND_URL}public/esign/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
  })
  if (!res.ok) {
    let message = 'Something went wrong. Please try again.'
    try {
      const j = await res.json()
      if (j?.message) message = j.message
    } catch {
      if (res.status === 429) message = 'Too many attempts. Wait a minute and try again.'
    }
    throw new SignError(message, res.status)
  }
  return res
}

async function publicJSON<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const res = await publicPost(path, body)
  const j = await res.json()
  return j.data as T
}

export interface Creds { token: string; session?: string }

export const signer = {
  open: (token: string) => publicJSON<OpenState>('open', { token }),
  sendCode: (token: string) => publicJSON<null>('code', { token }),
  verify: (token: string, code = '') => publicJSON<{ session: string }>('verify', { token, code }),
  view: (c: Creds) => publicJSON<SigningView>('view', { ...c }),
  document: async (c: Creds) => (await publicPost('document', { ...c })).arrayBuffer(),
  sign: (c: Creds, body: {
    consent: boolean; consent_version: string; privacy_version: string; signature_method: string
    signature: string; initials?: string; values: Record<string, string>
  }) => publicJSON<{ envelope_status: string }>('sign', { ...c, ...body }),
  approve: (c: Creds, consent_version: string, privacy_version: string) =>
    publicJSON<{ envelope_status: string }>('approve', { ...c, consent: true, consent_version, privacy_version }),
  decline: (c: Creds, reason: string) => publicJSON<null>('decline', { ...c, reason }),
  copy: async (c: Creds): Promise<{ blob: Blob; name: string }> => {
    const res = await publicPost('copy', { ...c })
    const cd = res.headers.get('Content-Disposition') ?? ''
    const m = cd.match(/filename="?([^"]+)"?/)
    return { blob: await res.blob(), name: m?.[1] ?? 'document.pdf' }
  },
  check: (sha256: string) => publicJSON<SealCheck>('check', { sha256 }),
}
