import { P } from '../keys'
import { contextsOf, type Me } from '../me'
import { roleOf, tabsFor } from '../tabs'

const names = (perms: string[]) => tabsFor(perms).map(t => t.name)

describe('tab selection', () => {
  it('gives a teacher Home, Attendance, Classes, Messages, Calendar, More', () => {
    expect(names([P.attendanceMark, P.attendanceRead, P.sectionRead])).toEqual([
      'index',
      'attendance',
      'classes',
      'messages',
      'calendar',
      'more',
    ])
  })

  it('gives a parent Home, Fees, Messages, Calendar, More', () => {
    expect(names([P.childRead, P.feesRead, P.messagesRead, P.calendarRead])).toEqual([
      'index',
      'fees',
      'messages',
      'calendar',
      'more',
    ])
  })

  it('hides a tab whose permission is missing', () => {
    expect(names([P.attendanceMark])).toEqual(['index', 'attendance', 'more'])
  })

  it('prefers the teacher set when a person is both', () => {
    expect(roleOf([P.childRead, P.attendanceMark])).toBe('teacher')
  })

  it('gives no tabs without a teacher or parent role (the app shows the not-available screen)', () => {
    expect(roleOf(['fees.payment.record_cash'])).toBeNull()
    expect(names(['fees.payment.record_cash'])).toEqual([])
  })
})

describe('contextsOf', () => {
  it('merges organisation-wide permissions into each school', () => {
    const me: Me = {
      personId: 'p1',
      platformPermissions: [],
      organisations: [
        {
          organisationId: 'o1',
          name: 'Greenfield',
          schools: [
            { schoolId: '*', name: null, permissions: [P.attendanceRead] },
            { schoolId: 's1', name: 'Greenfield Public School', permissions: [P.attendanceMark] },
          ],
        },
      ],
    }
    expect(contextsOf(me)).toEqual([
      {
        organisationId: 'o1',
        organisationName: 'Greenfield',
        schoolId: 's1',
        schoolName: 'Greenfield Public School',
        permissions: [P.attendanceRead, P.attendanceMark],
      },
    ])
  })
})
