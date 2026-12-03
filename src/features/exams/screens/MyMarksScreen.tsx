// Teacher "My marks": every sheet of the open exams the teacher enters marks for, with progress and status.
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { formatDate, formatNumber } from '@/shared/i18n'
import { useCurrentContext } from '@/shared/permissions'
import { AppText, EmptyState, ErrorState, ListItem, LoadingSkeleton, Screen, StatusChip, type Tone } from '@/shared/ui'
import type { MyMarkSheet, SheetStatus } from '../api'
import { useMyMarkSheets } from '../hooks'

export const statusTone: Record<SheetStatus, Tone> = { open: 'warning', submitted: 'info', verified: 'success' }

export function MyMarksScreen() {
  const { t } = useTranslation('exams')
  const schoolId = useCurrentContext().current?.schoolId ?? null
  const query = useMyMarkSheets(schoolId)

  return (
    <Screen refreshing={query.isRefetching} onRefresh={() => void query.refetch()}>
      <AppText variant="title" accessibilityRole="header">
        {t('myMarks')}
      </AppText>
      {query.isPending ? (
        <LoadingSkeleton />
      ) : query.isError && !query.data ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : query.data.length === 0 ? (
        <EmptyState icon="edit-3" title={t('noSheets')} body={t('noSheetsBody')} />
      ) : (
        query.data.map(sh => (
          <ListItem
            key={`${sh.paperId}:${sh.groupId}`}
            testID={`sheet-${sh.paperId}-${sh.groupId}`}
            title={`${sh.subjectName} · ${sh.groupName}`}
            subtitle={subtitle(sh, (k, o) => t(k, o))}
            trailing={<StatusChip tone={statusTone[sh.status]} label={t(`status.${sh.status}`)} />}
            onPress={() =>
              router.navigate(`/mark-sheet/${encodeURIComponent(sh.paperId)}/${encodeURIComponent(sh.groupId)}`)
            }
          />
        ))
      )}
    </Screen>
  )
}

// "Half-Yearly · 14 Dec 2026 · 12 of 30 entered · until 20 Dec 2026"
function subtitle(sh: MyMarkSheet, t: (k: string, o: Record<string, string>) => string) {
  const parts = [sh.examName]
  if (sh.date) parts.push(formatDate(sh.date))
  parts.push(t('progress', { entered: formatNumber(sh.entered), total: formatNumber(sh.total) }))
  parts.push(t('until', { date: formatDate(sh.marksUntil) }))
  return parts.join(' · ')
}
