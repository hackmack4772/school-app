// Permission keys the app checks. Keys must exist in the backend catalogue; the backend enforces them again.
export const P = {
  attendanceMark: 'attendance.section.mark',
  attendanceRead: 'attendance.section.read',
  feesRead: 'fees.invoice.read',
  feesPayOnline: 'fees.payment.pay_online',
  messagesRead: 'comm.message.read',
  calendarRead: 'calendar.event.read',
  childRead: 'people.child.read',
  marksEnter: 'assessment.marks.enter',
  sectionRead: 'acad.section.read', // staff list of announcements (teachers have it, not comm.message.read)
} as const

export type PermissionKey = (typeof P)[keyof typeof P]
