// Child profile hooks: the profile, the photo, consent answers and the correction form (writes go straight to the server).
import { useCallback, useMemo, useRef, useState } from 'react'
import { randomUUID } from 'expo-crypto'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { env } from '@/config/env'
import { ApiError, isRetryable } from '@/shared/api'
import { getAccessToken } from '@/shared/auth/session'
import i18n, { isLanguage } from '@/shared/i18n'
import { hapticSuccess, toast } from '@/shared/ui'
import {
  childPhotoPath,
  fetchChildProfile,
  fetchConsents,
  fetchCorrections,
  postConsent,
  postCorrection,
  type ChildProfile,
  type ConsentAnswer,
  type Correction,
} from './api'

export function useChildProfile(studentId: string) {
  return useQuery({
    queryKey: ['me', 'profile', studentId],
    queryFn: () => fetchChildProfile(studentId),
    enabled: !!studentId,
  })
}

// The photo route needs the bearer token; `?v=` from photoUrl keeps the image cache fresh
export function useChildPhoto(studentId: string, photoUrl: string | null | undefined) {
  const token = useQuery({ queryKey: ['me', 'photo-token'], queryFn: getAccessToken, enabled: !!photoUrl })
  if (!photoUrl || !token.data) return null
  const version = photoUrl.includes('?') ? photoUrl.slice(photoUrl.indexOf('?')) : ''
  return {
    uri: `${env.apiUrl}${childPhotoPath(studentId)}${version}`,
    headers: { Authorization: `Bearer ${token.data}` },
  }
}

export function useConsents(studentId: string) {
  return useQuery({
    queryKey: ['me', 'consents', studentId],
    queryFn: () => fetchConsents(studentId),
    enabled: !!studentId,
  })
}

export type ConsentTry = { purpose: string; state: ConsentAnswer; noticeVersion: number }

// One answer at a time; a failed answer stays on screen with Retry, and the retry reuses its Idempotency-Key
export function useConsentAnswer(studentId: string) {
  const queryClient = useQueryClient()
  const keys = useRef<Record<string, string>>({})
  const [busy, setBusy] = useState<string | null>(null)
  const [failed, setFailed] = useState<(ConsentTry & { error: unknown }) | null>(null)

  const answer = useCallback(
    async (a: ConsentTry) => {
      const id = `${a.purpose}:${a.state}:${a.noticeVersion}`
      const key = (keys.current[id] ??= randomUUID())
      setBusy(a.purpose)
      setFailed(null)
      try {
        const language = isLanguage(i18n.language) ? i18n.language : 'en'
        const view = await postConsent(studentId, { ...a, language }, key)
        delete keys.current[id]
        queryClient.setQueryData(['me', 'consents', studentId], view)
        void queryClient.invalidateQueries({ queryKey: ['me', 'profile', studentId] })
        hapticSuccess()
        toast.show(i18n.t(`profile:consent.done.${a.state}`), 'success')
      } catch (error) {
        // A refusal by the server is final (the state or the notice changed): reload, and a new try is a new request
        if (!isRetryable(error)) {
          delete keys.current[id]
          void queryClient.invalidateQueries({ queryKey: ['me', 'consents', studentId] })
        }
        setFailed({ ...a, error })
      } finally {
        setBusy(null)
      }
    },
    [studentId, queryClient],
  )
  return { answer, busy, failed }
}

export function useCorrections(studentId: string) {
  return useQuery({
    queryKey: ['me', 'corrections', studentId],
    queryFn: () => fetchCorrections(studentId),
    enabled: !!studentId,
  })
}

// The fields a guardian may ask to correct (contract: correction_request.changes, plus the Kashmir additions)
export const TEXT_FIELDS = [
  'firstName',
  'lastName',
  'nameLocal',
  'nameAsInAadhaar',
  'fatherName',
  'motherName',
  'dateOfBirth',
  'motherTongue',
] as const
export const CHOICE_FIELDS = {
  gender: ['female', 'male', 'other', 'undisclosed'],
  bloodGroup: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown'],
} as const
export const ADDRESS_PARTS = ['line1', 'line2', 'city', 'district', 'state', 'pincode'] as const
export const NOTE_MAX = 500
export type CorrectionValues = Record<string, string>
export type CorrectionErrors = Record<string, string>

// The form starts from what the school holds today
export function valuesOf(p: ChildProfile): CorrectionValues {
  const v: CorrectionValues = { gender: p.gender ?? '', bloodGroup: p.health?.bloodGroup ?? '', note: '' }
  for (const f of TEXT_FIELDS) v[f] = p[f] ?? ''
  for (const k of ADDRESS_PARTS) v[`address.${k}`] = p.contact?.address?.[k] ?? ''
  return v
}

const now = (v: CorrectionValues, k: string) => (v[k] ?? '').trim()
const changed = (initial: CorrectionValues, v: CorrectionValues, k: string) => now(v, k) !== (initial[k] ?? '')

// Only what the parent changed is sent; the address goes as a whole
export function buildChanges(initial: CorrectionValues, v: CorrectionValues): Record<string, unknown> {
  const changes: Record<string, unknown> = {}
  for (const f of [...TEXT_FIELDS, ...Object.keys(CHOICE_FIELDS)]) if (changed(initial, v, f)) changes[f] = now(v, f)
  if (ADDRESS_PARTS.some(k => changed(initial, v, `address.${k}`)))
    changes.address = Object.fromEntries(ADDRESS_PARTS.map(k => [k, now(v, `address.${k}`) || null]))
  return changes
}

const DATE = /^\d{4}-\d{2}-\d{2}$/
const PINCODE = /^[1-9][0-9]{5}$/

// Checks the form before it is sent; the server checks every value again
export function validateCorrection(initial: CorrectionValues, v: CorrectionValues): CorrectionErrors {
  const e: CorrectionErrors = {}
  for (const f of TEXT_FIELDS) {
    if (!changed(initial, v, f)) continue
    const value = now(v, f)
    if (!value) e[f] = 'profile:correction.cannotClear'
    else if (value.length > (f === 'motherTongue' ? 50 : 120)) e[f] = 'profile:correction.tooLong'
  }
  const dob = now(v, 'dateOfBirth')
  const today = new Date().toISOString().slice(0, 10)
  if (dob && changed(initial, v, 'dateOfBirth') && (!DATE.test(dob) || isNaN(Date.parse(dob)) || dob > today))
    e.dateOfBirth = 'profile:correction.invalidDate'
  for (const k of ADDRESS_PARTS)
    if (now(v, `address.${k}`).length > 120) e[`address.${k}`] = 'profile:correction.tooLong'
  const pincode = now(v, 'address.pincode')
  if (pincode && !PINCODE.test(pincode)) e['address.pincode'] = 'profile:correction.invalidPincode'
  if (now(v, 'note').length > NOTE_MAX) e.note = 'profile:correction.noteTooLong'
  else if (!Object.keys(e).length && !now(v, 'note') && !Object.keys(buildChanges(initial, v)).length)
    e.note = 'profile:correction.nothing'
  return e
}

// What was typed survives leaving the screen and a failed send (kept in memory only, never on disk)
const drafts = new Map<string, CorrectionValues>()

export function useCorrectionForm(studentId: string, profile: ChildProfile, onSent: () => void) {
  const queryClient = useQueryClient()
  const initial = useMemo(() => valuesOf(profile), [profile])
  const [values, setValues] = useState<CorrectionValues>(() => drafts.get(studentId) ?? initial)
  const [errors, setErrors] = useState<CorrectionErrors>({})
  const [failure, setFailure] = useState<unknown>(null)
  const [saving, setSaving] = useState(false)
  const attempt = useRef<{ body: string; key: string } | null>(null)

  const set = useCallback(
    (k: string, value: string) => {
      const next = { ...values, [k]: value }
      drafts.set(studentId, next)
      setValues(next)
    },
    [studentId, values],
  )

  const submit = useCallback(async () => {
    if (saving) return
    const e = validateCorrection(initial, values)
    setErrors(e)
    setFailure(null)
    if (Object.keys(e).length) return
    const note = now(values, 'note')
    const body = { changes: buildChanges(initial, values), ...(note ? { note } : {}) }
    // The same request keeps its Idempotency-Key on a retry; an edited one gets a new key
    const json = JSON.stringify(body)
    if (attempt.current?.body !== json) attempt.current = { body: json, key: randomUUID() }
    setSaving(true)
    try {
      const created = await postCorrection(studentId, body, attempt.current.key)
      attempt.current = null
      drafts.delete(studentId)
      queryClient.setQueryData<Correction[]>(['me', 'corrections', studentId], (old = []) => [
        created,
        ...old.filter(c => c.requestId !== created.requestId),
      ])
      hapticSuccess()
      toast.show(i18n.t('profile:correction.sent'), 'success')
      onSent()
    } catch (error) {
      const code = error instanceof ApiError ? error.code : null
      const field = code === 'validation-failed' ? (error as ApiError).problem.detail : null
      // The server names the field it refused; an open request means the list on screen is stale
      if (field && typeof field === 'object' && 'field' in field)
        setErrors({ [String(field.field)]: 'errors:validation-failed' })
      if (code === 'correction-pending')
        void queryClient.invalidateQueries({ queryKey: ['me', 'corrections', studentId] })
      setFailure(error)
    } finally {
      setSaving(false)
    }
  }, [saving, initial, values, studentId, queryClient, onSent])

  return { values, set, errors, failure, saving, submit }
}
