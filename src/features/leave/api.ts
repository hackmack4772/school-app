// Parent leave requests (contract: school-backend/docs/contracts/attendance-complete.md): list and the request via the outbox.
import { apiRequest } from '@/shared/api'
import { outbox } from '@/shared/offline'

export type LeaveStatus = 'pending' | 'approved' | 'rejected'

// GET /me/children/{studentId}/leave-requests
export type LeaveRequest = {
  id: string
  studentId: string
  from: string // YYYY-MM-DD
  to: string
  reason: string
  status: LeaveStatus
  createdAt: string
}

// One request per child and date range: a second tap of the same request replaces the queued one
export const leaveKey = (studentId: string, from: string, to: string) => `leave:${studentId}:${from}:${to}`

export function fetchLeaveRequests(studentId: string): Promise<LeaveRequest[]> {
  return apiRequest<{ items: LeaveRequest[] }>(`/me/children/${encodeURIComponent(studentId)}/leave-requests`).then(
    r => r.items,
  )
}

// The reason is free text the contract needs; it sits in the phone's queue only until sent
export async function queueLeaveRequest(input: {
  studentId: string
  from: string
  to: string
  reason: string
  label: string
}) {
  const item = await outbox.enqueue({
    method: 'POST',
    path: `/me/children/${encodeURIComponent(input.studentId)}/leave-requests`,
    body: { from: input.from, to: input.to, reason: input.reason },
    dedupeKey: leaveKey(input.studentId, input.from, input.to),
    label: input.label,
  })
  void outbox.flush()
  return item
}
