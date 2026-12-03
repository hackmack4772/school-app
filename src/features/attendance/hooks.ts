// Attendance hooks: sections, the register (server marks + any unsent save on top), and the save.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import i18n from '@/shared/i18n'
import { useOutbox } from '@/shared/offline'
import { hapticSuccess, toast } from '@/shared/ui'
import {
  fetchMySections,
  fetchPeriodRegister,
  fetchRegister,
  periodKey,
  queueAttendance,
  queuePeriodAttendance,
  registerKey,
  type AttendanceStatus,
  type Mark,
  type RegisterStudent,
} from './api'

export function useMySections(schoolId: string | null) {
  return useQuery({
    queryKey: ['attendance', 'sections', schoolId],
    queryFn: () => fetchMySections(schoolId!),
    enabled: !!schoolId,
  })
}

// Offline the last fetched register stays in the query cache and is shown as is
export function useRegisterQuery(schoolId: string | null, sectionId: string, date: string) {
  return useQuery({
    queryKey: ['attendance', 'register', schoolId, sectionId, date],
    queryFn: () => fetchRegister(schoolId!, sectionId, date),
    enabled: !!schoolId,
  })
}

// One lesson's register (period mode); same cache-while-offline behaviour as the daily one
export function usePeriodRegisterQuery(schoolId: string | null, date: string, periodId: string, groupId: string) {
  return useQuery({
    queryKey: ['attendance', 'period', schoolId, date, periodId, groupId],
    queryFn: () => fetchPeriodRegister(schoolId!, date, periodId, groupId),
    enabled: !!schoolId,
  })
}

// Marks of this register still waiting in the outbox (they are the current state until sent)
export function usePendingMarks(sectionId: string, date: string): Mark[] | null {
  return usePendingFor(registerKey(sectionId, date))
}

export function usePeriodPendingMarks(date: string, periodId: string, groupId: string): Mark[] | null {
  return usePendingFor(periodKey(date, periodId, groupId))
}

function usePendingFor(key: string): Mark[] | null {
  const item = useOutbox().pending.find(i => i.dedupeKey === key)
  return (item?.body as { marks?: Mark[] } | undefined)?.marks ?? null
}

// Local register state: saved (or unsent) marks first, then approved leave, other unmarked students start present
export function useRegister(students: RegisterStudent[], pendingMarks: Mark[] | null) {
  const [changed, setChanged] = useState<Record<string, AttendanceStatus>>({})
  const base = useMemo(() => {
    const m: Record<string, AttendanceStatus> = {}
    students.forEach(st => (m[st.studentId] = st.status ?? st.suggested ?? 'present'))
    pendingMarks?.forEach(pm => (m[pm.studentId] = pm.status))
    return m
  }, [students, pendingMarks])
  const statusOf = useCallback((id: string) => changed[id] ?? base[id] ?? 'present', [changed, base])
  const setStatus = useCallback((id: string, s: AttendanceStatus) => setChanged(m => ({ ...m, [id]: s })), [])
  // Everyone present except students on approved leave; the teacher then taps the exceptions
  const allPresent = useCallback(
    () => setChanged(Object.fromEntries(students.map(st => [st.studentId, st.suggested ?? 'present']))),
    [students],
  )
  const list: Mark[] = students.map(st => ({ studentId: st.studentId, status: statusOf(st.studentId) }))
  return { list, statusOf, setStatus, allPresent }
}

export function useSaveAttendance(schoolId: string | null, sectionId: string, date: string, pending: boolean) {
  const queue = useCallback(
    (marks: Mark[], label: string) => queueAttendance({ schoolId: schoolId!, sectionId, date, marks, label }),
    [schoolId, sectionId, date],
  )
  return useQueuedSave(schoolId, [['attendance', 'register', schoolId, sectionId, date]], pending, queue)
}

// Once sent, the lesson and the Home "today" card (Marked) are reloaded
export function useSavePeriodAttendance(
  schoolId: string | null,
  date: string,
  periodId: string,
  groupId: string,
  pending: boolean,
) {
  const queue = useCallback(
    (marks: Mark[], label: string) =>
      queuePeriodAttendance({ schoolId: schoolId!, date, periodId, groupId, marks, label }),
    [schoolId, date, periodId, groupId],
  )
  const reload = [
    ['attendance', 'period', schoolId, date, periodId, groupId],
    ['timetable', 'today', schoolId],
  ]
  return useQueuedSave(schoolId, reload, pending, queue)
}

// Queue the save in the outbox; once the queued item has been sent, reload the given queries
function useQueuedSave(
  schoolId: string | null,
  reloadKeys: unknown[][],
  pending: boolean,
  queue: (marks: Mark[], label: string) => Promise<unknown>,
) {
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const queryClient = useQueryClient()

  const keys = JSON.stringify(reloadKeys)
  const wasPending = useRef(pending)
  useEffect(() => {
    if (wasPending.current && !pending)
      (JSON.parse(keys) as unknown[][]).forEach(queryKey => void queryClient.invalidateQueries({ queryKey }))
    wasPending.current = pending
  }, [pending, queryClient, keys])

  const save = useCallback(
    async (marks: Mark[], label: string) => {
      if (!schoolId || saving) return
      setSaving(true)
      try {
        await queue(marks, label)
        setSaved(true)
        hapticSuccess()
        toast.show(i18n.t('attendance:saved'), 'success')
      } finally {
        setSaving(false)
      }
    },
    [schoolId, saving, queue],
  )
  return { save, saving, saved }
}

// Today's date in the phone's time zone as YYYY-MM-DD
export function today(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
