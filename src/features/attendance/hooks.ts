// Attendance hooks: roster and sections (mocked for now), the register being edited, and the save.
import { useCallback, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import i18n from '@/shared/i18n'
import { useIsPending } from '@/shared/offline'
import { hapticSuccess, toast } from '@/shared/ui'
import { fetchMySections, fetchRoster, queueAttendance, registerKey, type AttendanceStatus, type Mark } from './api'

export function useMySections(schoolId: string | null) {
  return useQuery({
    queryKey: ['attendance', 'sections', schoolId],
    queryFn: () => fetchMySections(schoolId!),
    enabled: !!schoolId,
  })
}

export function useRoster(schoolId: string | null, sectionId: string, date: string) {
  return useQuery({
    queryKey: ['attendance', 'roster', schoolId, sectionId, date],
    queryFn: () => fetchRoster(schoolId!, sectionId, date),
    enabled: !!schoolId,
  })
}

// Local register state: everyone starts present, the teacher changes the exceptions
export function useRegister(studentIds: string[]) {
  const [changed, setChanged] = useState<Record<string, AttendanceStatus>>({})
  const statusOf = useCallback((id: string) => changed[id] ?? 'present', [changed])
  const setStatus = useCallback((id: string, s: AttendanceStatus) => setChanged(m => ({ ...m, [id]: s })), [])
  const allPresent = useCallback(() => setChanged({}), [])
  const list: Mark[] = studentIds.map(studentId => ({ studentId, status: statusOf(studentId) }))
  return { list, statusOf, setStatus, allPresent }
}

export function useSaveAttendance(schoolId: string | null, sectionId: string, date: string) {
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const pending = useIsPending(registerKey(sectionId, date))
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
  return { save, saving, saved, pending }
}

// Today's date in the phone's time zone as YYYY-MM-DD
export function today(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
