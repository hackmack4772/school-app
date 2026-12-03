// Exams hooks: my mark sheets, one sheet's entry state (server marks + any unsent save), save and submit, child results.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, errorMessageKey } from '@/shared/api'
import i18n from '@/shared/i18n'
import { outbox, useOutbox } from '@/shared/offline'
import { hapticSuccess, toast } from '@/shared/ui'
import {
  fetchChildResults,
  fetchMarkSheet,
  fetchMyMarkSheets,
  queueMarks,
  sheetKey,
  submitSheet,
  type Absence,
  type MarkInput,
  type SheetStudent,
} from './api'

export function useMyMarkSheets(schoolId: string | null) {
  return useQuery({
    queryKey: ['exams', 'my-sheets', schoolId],
    queryFn: () => fetchMyMarkSheets(schoolId!),
    enabled: !!schoolId,
  })
}

export function useMarkSheet(schoolId: string | null, paperId: string, groupId: string) {
  return useQuery({
    queryKey: ['exams', 'sheet', schoolId, paperId, groupId],
    queryFn: () => fetchMarkSheet(schoolId!, paperId, groupId),
    enabled: !!schoolId,
  })
}

export function useChildResults(studentId: string) {
  return useQuery({
    queryKey: ['me', 'results', studentId],
    queryFn: () => fetchChildResults(studentId),
    enabled: !!studentId,
  })
}

// Server codes with their own message on this screen; anything else uses the shared error messages
export function marksErrorKey(e: unknown): string {
  const code = e instanceof ApiError ? e.code : (e as { code?: string } | null)?.code
  if (code === 'marks-window-closed') return 'exams:windowClosed'
  if (code === 'marks-incomplete') return 'exams:incomplete'
  if (code === 'sheet-not-open') return 'exams:locked'
  if (code === 'invalid-marks') return 'exams:invalidMarks'
  return errorMessageKey(e)
}

// A typed value is valid when empty or a number 0..max in steps of 0.5
export function markError(text: string, max: number): string | null {
  if (!text.trim()) return null
  const n = Number(text.trim().replace(',', '.'))
  if (!Number.isFinite(n) || n < 0 || n > max) return 'exams:outOfRange'
  if (!Number.isInteger(n * 2)) return 'exams:halfSteps'
  return null
}

type Entry = { text: string; absence: Absence | null }

// Local entry state: server marks first, then any save still waiting on the phone, then the teacher's edits
export function useMarkEntry(students: SheetStudent[], pending: MarkInput[] | null, max: number) {
  const [changed, setChanged] = useState<Record<string, Entry>>({})
  const base = useMemo(() => {
    const m: Record<string, Entry> = {}
    students.forEach(st => (m[st.studentId] = { text: st.marks == null ? '' : String(st.marks), absence: st.absence }))
    pending?.forEach(
      p => (m[p.studentId] = { text: p.marks == null ? '' : String(p.marks), absence: p.absence ?? null }),
    )
    return m
  }, [students, pending])
  const entryOf = useCallback((id: string) => changed[id] ?? base[id] ?? { text: '', absence: null }, [changed, base])
  const setText = useCallback(
    (id: string, text: string) => setChanged(m => ({ ...m, [id]: { text, absence: null } })),
    [],
  )
  // Tapping the chosen absence again clears it
  const toggleAbsence = useCallback(
    (id: string, a: Absence) =>
      setChanged(m => ({ ...m, [id]: { text: '', absence: (m[id] ?? base[id])?.absence === a ? null : a } })),
    [base],
  )
  const errors = Object.fromEntries(
    students.map(st => [
      st.studentId,
      entryOf(st.studentId).absence ? null : markError(entryOf(st.studentId).text, max),
    ]),
  )
  const invalid = Object.values(errors).some(Boolean)
  // Only students with a mark or an absence are sent (partial save)
  const inputs = students.flatMap((st): MarkInput[] => {
    const e = entryOf(st.studentId)
    if (e.absence) return [{ studentId: st.studentId, absence: e.absence }]
    if (!e.text.trim() || errors[st.studentId]) return []
    return [{ studentId: st.studentId, marks: Number(e.text.trim().replace(',', '.')) }]
  })
  return { entryOf, setText, toggleAbsence, errors, invalid, inputs, entered: inputs.length }
}

// Marks of this sheet still waiting in the outbox, and the refused save (if any) to explain
export function useSheetOutbox(paperId: string, groupId: string) {
  const key = sheetKey(paperId, groupId)
  const view = useOutbox()
  const item = view.pending.find(i => i.dedupeKey === key)
  const failed = view.needsAttention.find(i => i.dedupeKey === key) ?? null
  return { pending: (item?.body as { marks?: MarkInput[] } | undefined)?.marks ?? null, failed }
}

// marks-incomplete lists missing students, invalid-marks the rows with a problem
type Detail = { missing?: string[]; problems?: { studentId: string }[] }

export function useSheetActions(schoolId: string | null, paperId: string, groupId: string, pending: boolean) {
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState<'save' | 'submit' | null>(null)
  const [error, setError] = useState<{ key: string; missing: string[] } | null>(null)
  const reload = useCallback(() => queryClient.invalidateQueries({ queryKey: ['exams'] }), [queryClient])

  // Once the queued save is sent, reload the sheet to show the server's marks
  const wasPending = useRef(pending)
  useEffect(() => {
    if (wasPending.current && !pending) void reload()
    wasPending.current = pending
  }, [pending, reload])

  const queue = useCallback(
    (marks: MarkInput[], label: string) => queueMarks({ schoolId: schoolId!, paperId, groupId, marks, label }),
    [schoolId, paperId, groupId],
  )

  const save = useCallback(
    async (marks: MarkInput[], label: string) => {
      if (!schoolId || busy) return
      setBusy('save')
      setError(null)
      try {
        await queue(marks, label)
        void outbox.flush()
        hapticSuccess()
        toast.show(i18n.t('exams:saved'), 'success')
      } finally {
        setBusy(null)
      }
    },
    [schoolId, busy, queue],
  )

  // Send the latest marks first; submit only once they reached the server
  const submit = useCallback(
    async (marks: MarkInput[], label: string) => {
      if (!schoolId || busy) return
      setBusy('submit')
      setError(null)
      try {
        if (marks.length) await queue(marks, label)
        await outbox.flush({ force: true })
        const key = sheetKey(paperId, groupId)
        const { pending: waiting, needsAttention } = outbox.getState()
        const refused = needsAttention.find(i => i.dedupeKey === key)
        if (refused) return setError({ key: marksErrorKey(refused), missing: [] })
        if (waiting.some(i => i.dedupeKey === key)) return setError({ key: 'exams:notSent', missing: [] })
        await submitSheet(schoolId, paperId, groupId)
        hapticSuccess()
        toast.show(i18n.t('exams:submitted'), 'success')
        void reload()
      } catch (e) {
        const detail = e instanceof ApiError ? (e.problem.detail as Detail | undefined) : undefined
        setError({ key: marksErrorKey(e), missing: detail?.missing ?? detail?.problems?.map(p => p.studentId) ?? [] })
      } finally {
        setBusy(null)
      }
    },
    [schoolId, busy, queue, paperId, groupId, reload],
  )
  return { save, submit, busy, error }
}
