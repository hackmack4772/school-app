// Leave hooks: the child's requests, the ones still on the phone, and the request form.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import i18n from '@/shared/i18n'
import { useOutbox } from '@/shared/offline'
import { hapticSuccess, toast } from '@/shared/ui'
import { fetchLeaveRequests, queueLeaveRequest } from './api'

export function useLeaveRequests(studentId: string | null) {
  return useQuery({
    queryKey: ['me', 'leave', studentId],
    queryFn: () => fetchLeaveRequests(studentId!),
    enabled: !!studentId,
  })
}

// Requests for this child still waiting in the outbox; once they are sent the list is reloaded
export function usePendingLeave(studentId: string | null) {
  const pending = useOutbox().pending.filter(i => i.dedupeKey.startsWith(`leave:${studentId}:`))
  const queryClient = useQueryClient()
  const count = useRef(pending.length)
  useEffect(() => {
    if (pending.length < count.current) void queryClient.invalidateQueries({ queryKey: ['me', 'leave', studentId] })
    count.current = pending.length
  }, [pending.length, queryClient, studentId])
  return pending.map(i => i.body as { from: string; to: string; reason: string })
}

const DATE = /^\d{4}-\d{2}-\d{2}$/
export type LeaveErrors = Partial<Record<'from' | 'to' | 'reason', string>>

// Checks the form before it is queued; the server checks the active year and past dates again
export function validateLeave(v: { from: string; to: string; reason: string }): LeaveErrors {
  const e: LeaveErrors = {}
  if (!DATE.test(v.from) || isNaN(Date.parse(v.from))) e.from = 'leave:invalidDate'
  if (!DATE.test(v.to) || isNaN(Date.parse(v.to))) e.to = 'leave:invalidDate'
  else if (!e.from && v.to < v.from) e.to = 'leave:toBeforeFrom'
  if (!v.reason.trim()) e.reason = 'leave:reasonRequired'
  return e
}

export function useLeaveForm(studentId: string | null, childName: string) {
  const [values, setValues] = useState({ from: '', to: '', reason: '' })
  const [errors, setErrors] = useState<LeaveErrors>({})
  const [saving, setSaving] = useState(false)
  const set = useCallback((k: keyof typeof values, v: string) => setValues(x => ({ ...x, [k]: v })), [])

  const submit = useCallback(async () => {
    if (!studentId || saving) return
    const v = { from: values.from.trim(), to: values.to.trim(), reason: values.reason.trim() }
    const e = validateLeave(v)
    setErrors(e)
    if (Object.keys(e).length) return
    setSaving(true)
    try {
      await queueLeaveRequest({ studentId, ...v, label: `${i18n.t('leave:title')} · ${childName}` })
      setValues({ from: '', to: '', reason: '' })
      hapticSuccess()
      toast.show(i18n.t('leave:queued'), 'success')
    } finally {
      setSaving(false)
    }
  }, [studentId, childName, values, saving])

  return { values, set, errors, saving, submit }
}
