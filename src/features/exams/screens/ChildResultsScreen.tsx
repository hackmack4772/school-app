// A child's published exam results: overall percent, grade and pass, then each subject's marks and grade.
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { formatDate, formatNumber } from '@/shared/i18n'
import { childLabel, useCurrentContext } from '@/shared/permissions'
import { makeStyles } from '@/shared/theme'
import { AppText, Banner, Card, EmptyState, ErrorState, LoadingSkeleton, Screen, StatusChip } from '@/shared/ui'
import type { ExamResult, PaperResult } from '../api'
import { useChildResults } from '../hooks'

export function ChildResultsScreen({ studentId }: { studentId: string }) {
  const { t } = useTranslation('exams')
  const child = useCurrentContext().children.find(c => c.studentId === studentId)
  const query = useChildResults(studentId)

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
      ) : query.data.length === 0 ? (
        <EmptyState icon="award" title={t('noResults')} body={t('noResultsBody')} />
      ) : (
        query.data.map(r => <ExamCard key={r.examId} result={r} />)
      )}
    </Screen>
  )
}

function ExamCard({ result: r }: { result: ExamResult }) {
  const { t } = useTranslation('exams')
  const s = useStyles()
  return (
    <Card testID={`result-${r.examId}`}>
      <AppText variant="subtitle" accessibilityRole="header">
        {r.examName}
      </AppText>
      <AppText variant="caption" color="textMuted">
        {t('publishedOn', { date: formatDate(r.publishedAt) })}
      </AppText>
      {r.outOfDate && (
        <Banner testID={`result-${r.examId}-outdated`} tone="warning">
          {t('outOfDate')}
        </Banner>
      )}
      <View style={s.overall}>
        {r.percent != null && (
          <AppText variant="display" testID={`result-${r.examId}-percent`}>
            {formatNumber(r.percent / 100, { style: 'percent', maximumFractionDigits: 1 })}
          </AppText>
        )}
        {r.grade && <StatusChip tone="info" label={t('grade', { grade: r.grade })} />}
        <StatusChip
          testID={`result-${r.examId}-passed`}
          tone={r.passed ? 'success' : 'danger'}
          label={t(r.passed ? 'passed' : 'notPassed')}
        />
      </View>
      {r.papers.map(p => (
        <PaperRow key={p.subjectName} paper={p} testID={`result-${r.examId}-${p.subjectName}`} />
      ))}
    </Card>
  )
}

function PaperRow({ paper: p, testID }: { paper: PaperResult; testID: string }) {
  const { t } = useTranslation('exams')
  const s = useStyles()
  const score = p.absence
    ? t(`absence.${p.absence}`)
    : t('outOf', { marks: formatNumber(p.marks ?? 0), max: formatNumber(p.maxMarks) })
  return (
    <View style={s.paper} testID={testID}>
      <View style={s.flex}>
        <AppText>{p.subjectName}</AppText>
        <AppText variant="caption" color={p.passed === false ? 'danger' : 'textMuted'}>
          {p.passed === false ? `${score} · ${t('notPassed')}` : score}
        </AppText>
      </View>
      {p.grade ? <AppText variant="subtitle">{p.grade}</AppText> : null}
    </View>
  )
}

const useStyles = makeStyles(t => ({
  overall: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.spacing.sm },
  paper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingVertical: t.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: t.colors.border,
  },
  flex: { flex: 1 },
}))
