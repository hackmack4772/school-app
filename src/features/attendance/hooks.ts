// Attendance hooks: sections, the register (server marks + any unsent save on top), and the save.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import i18n from '@/shared/i18n'
import { useOutbox } from '@/shared/offline'
import { hapticSuccess, toast } from '@/shared/ui'
import {
  fetchMySections,
  fetchRegister,
  queueAttendance,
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

// Marks of this register still waiting in the outbox (they are the current state until sent)
export function usePendingMarks(sectionId: string, date: string): Mark[] | null {
  const key = registerKey(sectionId, date)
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
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const queryClient = useQueryClient()

  // Once the queued save is sent, reload the register to get the server's marks and submitted time
  const wasPending = useRef(pending)
  useEffect(() => {
    if (wasPending.current && !pending)
      void queryClient.invalidateQueries({ queryKey: ['attendance', 'register', schoolId, sectionId, date] })
    wasPending.current = pending
  }, [pending, queryClient, schoolId, sectionId, date])

  const save = useCallback(
    async (marks: Mark[], label: string) => {
      if (!schoolId || saving) return
      setSaving(true)
      try {
        await queueAttendance({ schoolId, sectionId, date, marks, label })
        setSaved(true)
        hapticSuccess()
        toast.show(i18n.t('attendance:saved'), 'success')
      } finally {
        setSaving(false)
      }
    },
    [schoolId, sectionId, date, saving],
  )
  return { save, saving, saved }
}

// Today's date in the phone's time zone as YYYY-MM-DD
export function today(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
