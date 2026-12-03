// Teacher Home card: today's periods in time order with the running one highlighted; a day off says so.
import { useTranslation } from 'react-i18next'
import { P, useCurrentContext, usePermission } from '@/shared/permissions'
import { AppText, Card, EmptyState, ErrorState, LoadingSkeleton } from '@/shared/ui'
import type { TimetableEntry } from '../api'
import { currentPeriodId, useMyToday, useNow } from '../hooks'
import { PeriodRow } from './PeriodRow'

export function TodayCard() {
  const { t } = useTranslation('timetable')
  const { current } = useCurrentContext()
  const allowed = usePermission(P.sectionRead)
  const schoolId = allowed ? (current?.schoolId ?? null) : null
  const query = useMyToday(schoolId)
  const now = useNow()
  if (!schoolId) return null

  const entries = query.data ?? []
  const nowId = currentPeriodId(entries, now)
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
        entries.map(e => (
          <PeriodRow
            key={`${e.periodId}:${e.groupId}`}
            testID={`today-${e.periodId}`}
            entry={e}
            details={[groupLabel(e), e.roomName ? t('room', { name: e.roomName }) : '']}
            current={e.periodId === nowId}
          />
        ))
      )}
    </Card>
  )
}

// "9-B" for the section's own group, "9-B · French" for an elective group
const groupLabel = (e: TimetableEntry) =>
  e.groupName && e.groupName !== e.sectionName ? `${e.sectionName} · ${e.groupName}` : e.sectionName
