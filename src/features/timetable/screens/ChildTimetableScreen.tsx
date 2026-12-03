// A child's week: weekday tabs (today first picked when it has periods) and each period's subject, teacher and room.
import { useState } from 'react'
import { ScrollView } from 'react-native'
import { useTranslation } from 'react-i18next'
import { childLabel, useCurrentContext } from '@/shared/permissions'
import { makeStyles } from '@/shared/theme'
import { AppText, EmptyState, ErrorState, LoadingSkeleton, Screen, StatusChip } from '@/shared/ui'
import { PeriodRow } from '../components/PeriodRow'
import { groupByWeekday, isoWeekday, useChildTimetable, weekdayName } from '../hooks'

export function ChildTimetableScreen({ studentId }: { studentId: string }) {
  const { t } = useTranslation('timetable')
  const s = useStyles()
  const child = useCurrentContext().children.find(c => c.studentId === studentId)
  const query = useChildTimetable(studentId)
  const days = groupByWeekday(query.data?.entries ?? [])
  const [picked, setPicked] = useState<number | null>(null)
  const today = query.data ? isoWeekday(query.data.date) : null
  const day = days.find(d => d.weekday === picked) ?? days.find(d => d.weekday === today) ?? days[0]

  return (
    <Screen refreshing={query.isRefetching} onRefresh={() => void query.refetch()}>
      {child && (
        <AppText variant="title" accessibilityRole="header">
          {childLabel(child)}
        </AppText>
      )}
      {query.isPending ? (
        <LoadingSkeleton />
      ) : query.isError && !query.data ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !day ? (
        <EmptyState icon="calendar" title={t('empty')} body={t('emptyBody')} />
      ) : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tabs}>
            {days.map(d => (
              <StatusChip
                key={d.weekday}
                testID={`timetable-day-${d.weekday}`}
                label={weekdayName(d.weekday)}
                accessibilityLabel={weekdayName(d.weekday, 'long')}
                selected={d.weekday === day.weekday}
                onPress={() => setPicked(d.weekday)}
              />
            ))}
          </ScrollView>
          {day.entries.map(e => (
            <PeriodRow
              key={`${e.periodId}:${e.groupId}`}
              testID={`timetable-${e.weekday}-${e.periodId}-${e.groupId}`}
              entry={e}
              details={[
                e.teachers.map(x => x.displayName).join(', '),
                e.roomName ? t('room', { name: e.roomName }) : '',
              ]}
            />
          ))}
        </>
      )}
    </Screen>
  )
}

const useStyles = makeStyles(t => ({
  tabs: { gap: t.spacing.sm },
}))
