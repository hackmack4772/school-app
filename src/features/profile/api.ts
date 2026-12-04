// Parent's child profile, consent and correction requests (contract: school-backend/docs/contracts/student-profile.md, "Parent" routes).
import { apiRequest } from '@/shared/api'

const child = (studentId: string) => `/me/children/${encodeURIComponent(studentId)}`

export type Address = {
  line1: string | null
  line2: string | null
  city: string | null
  district: string | null
  state: string | null
  pincode: string | null
}
// The server masks identifiers for a guardian; a plain string is cut to its last four here as well
export type Masked = { last4?: string | null; status?: string | null; sighted?: boolean } | string | null
export const IDENTIFIER_KINDS = ['apaar', 'pen', 'boardRegistration', 'boardRoll', 'aadhaar'] as const
export const last4Of = (v: Masked | undefined) => (typeof v === 'string' ? v.slice(-4) : (v?.last4 ?? null)) || null

// GET /me/children/{studentId}/profile
export type ChildProfile = {
  studentId: string
  displayName: string
  firstName?: string | null
  lastName?: string | null
  admissionNumber: string | null
  status: string
  dateOfBirth: string | null // YYYY-MM-DD
  gender: string | null
  photoUrl: string | null
  motherTongue?: string | null
  nationality?: string | null
  nameAsInAadhaar?: string | null
  nameLocal?: string | null
  fatherName?: string | null
  motherName?: string | null
  healthAlert?: string | null
  completeness: { done: number; total: number; missing: string[] }
  contact: {
    address: Address | null
    emergencyContacts: { position: number; name: string; relationship: string; phone: string }[]
  } | null
  identifiers: Partial<Record<(typeof IDENTIFIER_KINDS)[number], Masked>> | null
  health: { bloodGroup: string | null; allergies: string[]; conditions: string[]; notes: string | null } | null
  documents: { documentId: string; type: string; label: string | null; verifiedAt: string | null }[] | null
}

export const PURPOSES = [
  'core_records',
  'photo_publication',
  'third_party_sharing',
  'whatsapp_sms',
  'apaar',
  'winter_classes',
] as const
export type ConsentState = 'given' | 'refused' | 'withdrawn' | 'none'
export type ConsentAnswer = Exclude<ConsentState, 'none'>
export type ConsentRecord = {
  recordId: string
  state: ConsentAnswer
  method: 'app' | 'paper'
  guardian: { guardianId: string; displayName: string; relationship?: string | null }
  noticeVersion: number
  language: string
  recordedAt: string
  note?: string | null
}
// GET and POST /me/children/{studentId}/consents
export type ConsentView = {
  studentId: string
  canAnswer: boolean
  purposes: { purpose: string; state: ConsentState; current: ConsentRecord | null; history: ConsentRecord[] }[]
  notices: { purpose: string; version: number; text: Record<string, string> }[]
}

// GET and POST /me/children/{studentId}/corrections
export type Correction = {
  requestId: string
  studentId: string
  changes: Record<string, { from: unknown; to: unknown }>
  note: string | null
  status: 'pending' | 'approved' | 'rejected'
  createdAt: string
  decidedAt: string | null
  decisionNote: string | null
}

export const fetchChildProfile = (studentId: string) => apiRequest<ChildProfile>(`${child(studentId)}/profile`)
export const childPhotoPath = (studentId: string) => `${child(studentId)}/photo`
export const fetchConsents = (studentId: string) => apiRequest<ConsentView>(`${child(studentId)}/consents`)

// Sent directly (the answer must be known at once); the caller keeps the key so a retry is the same request
export function postConsent(
  studentId: string,
  body: { purpose: string; state: ConsentAnswer; noticeVersion: number; language: string },
  idempotencyKey: string,
) {
  return apiRequest<ConsentView>(`${child(studentId)}/consents`, {
    method: 'POST',
    body,
    headers: { 'Idempotency-Key': idempotencyKey },
  })
}

export async function fetchCorrections(studentId: string): Promise<Correction[]> {
  return (await apiRequest<{ items: Correction[] }>(`${child(studentId)}/corrections`)).items
}

// `changes` holds only the new values; the server fills in what they replace
export function postCorrection(
  studentId: string,
  body: { changes: Record<string, unknown>; note?: string },
  idempotencyKey: string,
) {
  return apiRequest<Correction>(`${child(studentId)}/corrections`, {
    method: 'POST',
    body,
    headers: { 'Idempotency-Key': idempotencyKey },
  })
}
