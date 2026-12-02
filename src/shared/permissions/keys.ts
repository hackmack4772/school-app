// Permission keys the app checks. Keys must exist in the backend catalogue; the backend enforces them again.
export const P = {
  attendanceMark: 'attendance.section.mark',
  attendanceRead: 'attendance.section.read',
  feesRead: 'fees.invoice.read',
  feesPayOnline: 'fees.payment.pay_online',
  // TODO(backend): proposed keys, not in the catalogue yet; tabs using them stay hidden until they are granted
  messagesRead: 'comm.message.read',
  calendarRead: 'calendar.event.read',
  childRead: 'people.child.read',
} as const

export type PermissionKey = (typeof P)[keyof typeof P]
