// Teacher Home card: today's periods in time order with the running one highlighted; a day off says so.
// In period mode each lesson opens its register; substitute and covered lessons are labelled.
import { View } from 'react-native'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { P, useCurrentContext, usePermission } from '@/shared/permissions'
import { makeStyles } from '@/shared/theme'
import { AppText, Button, Card, EmptyState, ErrorState, LoadingSkeleton } from '@/shared/ui'
import type { TimetableEntry, TodayEntry } from '../api'
import { currentPeriodId, useMyToday, useNow } from '../hooks'
import { PeriodRow } from './PeriodRow'

export function TodayCard() {
  const { t } = useTranslation('timetable')
  const s = useStyles()
  const { current } = useCurrentContext()
  const allowed = usePermission(P.sectionRead)
  const canMark = usePermission(P.attendanceMark)
  const schoolId = allowed ? (current?.schoolId ?? null) : null
  const query = useMyToday(schoolId)
  const now = useNow()
  if (!schoolId) return null

  const entries = query.data?.entries ?? []
  const nowId = currentPeriodId(entries, now)
  const open = (e: TodayEntry) =>
    router.push({
      pathname: '/attendance/period/[date]/[periodId]/[groupId]',
      params: { date: query.data!.date, periodId: e.periodId, groupId: e.groupId },
    })
  return (
    <Card testID="today-card">
      <AppText variant="subtitle" accessibilityRole="header">
        {t('todayTitle')}
      </AppText>
      {query.isPending ? (
        <LoadingSkeleton lines={3} />
      ) : query.isError && !query.data ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : entries.length === 0 ? (
        <EmptyState icon="sun" title={t('dayOff')} body={t('dayOffBody')} />
      ) : (
        entries.map(e => {
          const id = `today-${e.periodId}`
          // attendanceMarked is null for classes with a daily register; a covered lesson is marked by the substitute
          const markable = canMark && typeof e.attendanceMarked === 'boolean' && !e.coveredBy
          return (
            <View key={`${e.periodId}:${e.groupId}`} style={s.lesson}>
              <PeriodRow
                testID={id}
                entry={e}
                details={[
                  groupLabel(e),
                  e.roomName ? t('room', { name: e.roomName }) : '',
                  e.substitute && e.originalTeacher
                    ? t('substitutingFor', { name: e.originalTeacher.displayName })
                    : '',
                  e.coveredBy ? t('coveredBy', { name: e.coveredBy.displayName ?? '' }) : '',
                ]}
                current={e.periodId === nowId}
              />
              {markable && (
                <Button
                  testID={`${id}-mark`}
                  kind={e.attendanceMarked ? 'secondary' : 'primary'}
                  label={e.attendanceMarked ? t('marked') : t('markAttendance')}
                  accessibilityHint={t('markHint', { subject: e.subjectName })}
                  onPress={() => open(e)}
                />
              )}
            </View>
          )
        })
      )}
    </Card>
  )
}

// "9-B" for the section's own group, "9-B · French" for an elective group
const groupLabel = (e: TimetableEntry) =>
  e.groupName && e.groupName !== e.sectionName ? `${e.sectionName} · ${e.groupName}` : e.sectionName

const useStyles = makeStyles(t => ({
  lesson: { gap: t.spacing.xs },
}))
