import { describe, expect, it } from 'vitest'
import { checkFields, checkPeople, ENVELOPE_STATUS, RECIPIENT_STATUS, initialsOf, isPdfName, readingOrder, NOT_PDF } from '@/lib/esign'
import type { DraftField, DraftRecipient } from '@/types/esign'

const ann: DraftRecipient = { key: 'a', name: 'Ann Banda', email: 'ann@x.example', role: 'SIGNER', order: 1 }
const sig = (k: string): DraftField => ({ key: 'f' + k, recipient_key: k, type: 'SIGNATURE', page: 1, x: 0.1, y: 0.1, w: 0.2, h: 0.05, required: true, label: '' })

describe('send rules', () => {
  it('needs someone who acts', () => {
    expect(checkPeople([], 'EMAIL_CODE')).toMatch(/at least one person/)
    expect(checkPeople([{ ...ann, role: 'CC' }], 'EMAIL_CODE')).toMatch(/signer or approver/)
    expect(checkPeople([ann], 'EMAIL_CODE')).toBeNull()
  })
  it('checks emails, duplicates and access codes', () => {
    expect(checkPeople([{ ...ann, email: 'nope' }], 'LINK')).toMatch(/valid email/)
    expect(checkPeople([ann, { ...ann, key: 'b' }], 'LINK')).toMatch(/twice/)
    expect(checkPeople([ann], 'ACCESS_CODE')).toMatch(/access code/)
    expect(checkPeople([{ ...ann, access_code: 'ORANGE' }], 'ACCESS_CODE')).toBeNull()
  })
  it('every signer needs a signature field', () => {
    expect(checkFields([ann], [])).toMatch(/signature field for Ann Banda/)
    expect(checkFields([ann], [sig('a')])).toBeNull()
    expect(checkFields([{ ...ann, role: 'APPROVER' }], [])).toBeNull()
  })
})

describe('helpers', () => {
  it('every status has a word and an icon', () => {
    for (const s of [...Object.values(ENVELOPE_STATUS), ...Object.values(RECIPIENT_STATUS)]) {
      expect(s.label).toBeTruthy()
      expect(s.icon).toBeTruthy()
    }
  })
  it('only PDFs, with the plain message', () => {
    expect(isPdfName('a.PDF')).toBe(true)
    expect(isPdfName('a.docx', 'docx')).toBe(false)
    expect(NOT_PDF).toContain('Save it as PDF')
  })
  it('initials and field order', () => {
    expect(initialsOf('Ann mwila Banda')).toBe('AMB')
    const order = readingOrder([{ page: 2, x: 0, y: 0 }, { page: 1, x: 0.5, y: 0.5 }, { page: 1, x: 0.1, y: 0.5 }, { page: 1, x: 0, y: 0.1 }])
    expect(order.map((f) => `${f.page}:${f.x}:${f.y}`)).toEqual(['1:0:0.1', '1:0.1:0.5', '1:0.5:0.5', '2:0:0'])
  })
})
