/** External signing (backend modules/esign). */

export type EnvelopeStatus =
  | 'DRAFT' | 'SENT' | 'VIEWED' | 'PARTIALLY_SIGNED' | 'COMPLETED' | 'DECLINED' | 'EXPIRED' | 'CANCELLED'
export type RecipientRole = 'SIGNER' | 'APPROVER' | 'VIEWER' | 'CC'
export type RecipientStatus =
  | 'WAITING' | 'SENT' | 'EMAIL_FAILED' | 'VIEWED' | 'SIGNED' | 'APPROVED' | 'DECLINED' | 'REJECTED' | 'COPIED'
export type FieldType = 'SIGNATURE' | 'INITIALS' | 'DATE' | 'NAME' | 'TEXT'
export type VerifyMethod = 'EMAIL_CODE' | 'LINK' | 'ACCESS_CODE'
export type SigningOrder = 'PARALLEL' | 'SEQUENTIAL'

export interface ESignRecipient {
  id: string
  name: string
  email: string
  role: RecipientRole
  order: number
  status: RecipientStatus
  status_at: string | null
  notified_at: string | null
  viewed_at: string | null
  completed_at: string | null
  verified_by: string
  decline_reason: string
  last_reminded_at: string | null
  reminders: number
  locked_until: string | null
  user_id: string | null
  contact_id: string | null
}

export interface ESignField {
  id: string
  recipient_id: string
  type: FieldType
  page: number
  x: number
  y: number
  w: number
  h: number
  required: boolean
  label: string
  value: string
}

export interface ESignEvent {
  id: string
  seq: number
  event: string
  recipient_id: string | null
  actor_kind: string
  actor_name: string
  actor_email: string
  ip: string
  device: string
  verify_method: string
  document_hash: string
  details: string
  created_at: string
  purged: boolean
}

export interface Envelope {
  id: string
  tenant_id: string
  document_id: string
  contract_id: string | null
  sender_id: string
  sender_name: string
  title: string
  message: string
  status: EnvelopeStatus
  signing_order: SigningOrder
  verify_method: VerifyMethod
  expiry_days: number
  warn_days: number
  remind_every: number
  original_version: number
  original_hash: string
  original_pages: number
  final_version: number
  final_hash: string
  seal: string
  seal_key_id: string
  sent_at: string | null
  expires_at: string | null
  completed_at: string | null
  sealed_at: string | null
  declined_at: string | null
  cancelled_at: string | null
  cancel_reason: string
  expired_at: string | null
  created_at: string
  recipients: ESignRecipient[]
  fields: ESignField[]
  events?: ESignEvent[]
  chain_verified: boolean
  can_manage: boolean
  document_changed: boolean
  sealing: boolean
}

export interface Person {
  source: 'USER' | 'CONTACT'
  name: string
  email: string
  company?: string
  user_id?: string
  contact_id?: string
  contract_signer_id?: string
}

/** A recipient while the sender builds a request. key ties fields to people. */
export interface DraftRecipient {
  key: string
  name: string
  email: string
  role: RecipientRole
  order: number
  user_id?: string
  contact_id?: string
  contract_signer_id?: string
  access_code?: string
}

export interface DraftField {
  key: string
  recipient_key: string
  type: FieldType
  page: number
  x: number
  y: number
  w: number
  h: number
  required: boolean
  label: string
}

export interface EnvelopeInput {
  document_id: string
  contract_id?: string | null
  title: string
  message: string
  signing_order: SigningOrder
  verify_method: VerifyMethod
  expiry_days: number
  warn_days: number
  remind_every: number
  recipients: Omit<DraftRecipient, never>[]
  fields: Omit<DraftField, 'key'>[]
  send?: boolean
}

export interface InboxItem {
  envelope_id: string
  recipient_id: string
  document_id: string
  title: string
  sender_name: string
  role: RecipientRole
  status: RecipientStatus
  envelope_status: EnvelopeStatus
  sent_at: string | null
  expires_at: string | null
}

export interface ESignNotification {
  id: string
  envelope_id: string
  document_id: string
  kind: string
  text: string
  read_at: string | null
  created_at: string
}

/* ---- the signer (public) ---- */

export interface OpenState {
  state: 'VERIFY' | 'LOCKED' | 'CLOSED'
  closed_reason?: 'CANCELLED' | 'EXPIRED' | 'DECLINED'
  title: string
  sender_name: string
  organisation: string
  recipient_name: string
  role: RecipientRole
  email_hint: string
  verify_method: VerifyMethod
  expires_at: string | null
  locked_until?: string | null
  code_sent: boolean
  completed: boolean
  privacy_text: string
}

export interface SignerField {
  id: string
  type: FieldType
  page: number
  x: number
  y: number
  w: number
  h: number
  required: boolean
  label: string
  value: string
}

export interface SigningView {
  envelope_status: EnvelopeStatus
  sealing: boolean
  title: string
  sender_name: string
  organisation: string
  message: string
  recipient_name: string
  role: RecipientRole
  status: RecipientStatus
  can_act: boolean
  done: boolean
  can_download: boolean
  expires_at: string | null
  pages: number
  fields: SignerField[]
  today: string
  consent_version: string
  consent_text: string
  privacy_version: string
  privacy_text: string
}

export interface SealCheck {
  sealed: boolean
  seal_valid: boolean
  completed_at?: string
  reference?: string
}
