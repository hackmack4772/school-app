// A child's report card: the latest published card (or a picker when there are several titles) as one scrolling card.
import { useState } from 'react'
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { formatDate, formatNumber } from '@/shared/i18n'
import { childLabel, useCurrentContext } from '@/shared/permissions'
import { makeStyles } from '@/shared/theme'
import {
  AppText,
  Banner,
  Card,
  EmptyState,
  ErrorState,
  ListItem,
  LoadingSkeleton,
  Screen,
  StatusChip,
  type Tone,
} from '@/shared/ui'
import type { PromotionDecision, ReportCard } from '../api'
import { useChildReportCard, useChildReportCards } from '../hooks'

const percent = (p: number) => formatNumber(p / 100, { style: 'percent', maximumFractionDigits: 1 })
const DECISION_TONE: Record<PromotionDecision, Tone> = {
  promoted: 'success',
  'promoted-with-condition': 'warning',
  detained: 'danger',
  'not-decided': 'neutral',
}

export function ChildReportCardScreen({ studentId, cardId }: { studentId: string; cardId?: string }) {
  const { t } = useTranslation('reportCards')
  const child = useCurrentContext().children.find(c => c.studentId === studentId)
  const list = useChildReportCards(studentId)
  const [picked, setPicked] = useState<string | null>(cardId ?? null)
  const items = list.data ?? []
  // A notice opens its card; otherwise the latest published one
  const selectedId = items.some(i => i.cardId === picked) ? picked : (items[0]?.cardId ?? null)
  const card = useChildReportCard(studentId, selectedId)
  const outOfDate = card.data?.outOfDate || items.find(i => i.cardId === selectedId)?.outOfDate

  return (
    <Screen
      refreshing={list.isRefetching || card.isRefetching}
      onRefresh={() => void Promise.all([list.refetch(), card.refetch()])}
    >
      {child && (
        <AppText variant="title" accessibilityRole="header">
          {childLabel(child)}
        </AppText>
      )}
      {list.isPending ? (
        <LoadingSkeleton />
      ) : list.isError && !list.data ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState icon="file-text" title={t('empty')} body={t('emptyBody')} />
      ) : (
        <>
          {items.length > 1 && (
            <Card testID="report-card-list">
              {items.map(i => (
                <ListItem
                  key={i.cardId}
                  testID={`report-card-item-${i.cardId}`}
                  icon="file-text"
                  title={i.title}
                  subtitle={t('publishedOn', { date: formatDate(i.publishedAt) })}
                  selected={i.cardId === selectedId}
                  onPress={() => setPicked(i.cardId)}
                />
              ))}
            </Card>
          )}
          {outOfDate && (
            <Banner testID="report-card-outdated" tone="warning">
              {t('outOfDate')}
            </Banner>
          )}
          {card.isPending ? (
            <LoadingSkeleton />
          ) : card.isError && !card.data ? (
            <ErrorState error={card.error} onRetry={() => void card.refetch()} />
          ) : (
            <CardView card={card.data} />
          )}
        </>
      )}
    </Screen>
  )
}

function CardView({ card: c }: { card: ReportCard }) {
  const { t } = useTranslation('reportCards')
  const s = useStyles()
  const student = [
    t('section', { section: c.student.section }),
    c.student.rollNo ? t('rollNo', { rollNo: c.student.rollNo }) : null,
    c.student.admissionNo ? t('admissionNo', { admissionNo: c.student.admissionNo }) : null,
  ]
  return (
    <>
      <Card testID="report-card-header">
        <AppText variant="subtitle" accessibilityRole="header">
          {c.school.name}
        </AppText>
        {c.school.address ? (
          <AppText variant="caption" color="textMuted">
            {c.school.address}
          </AppText>
        ) : null}
        <AppText variant="title">{c.title}</AppText>
        <AppText color="textMuted">{t('year', { year: c.year })}</AppText>
        <AppText variant="subtitle">{c.student.displayName}</AppText>
        <AppText color="textMuted">{student.filter(Boolean).join(' · ')}</AppText>
        {c.superseded && <Banner tone="neutral">{t('superseded')}</Banner>}
      </Card>

      {c.columns.map(col => {
        const total = c.totals.find(x => x.examId === col.examId)
        return (
          <Card key={col.examId} testID={`report-card-exam-${col.examId}`}>
            <AppText variant="subtitle" accessibilityRole="header">
              {col.examName}
            </AppText>
            <View style={s.row}>
              <AppText variant="caption" color="textMuted" style={s.subject}>
                {t('subject')}
              </AppText>
              <AppText variant="caption" color="textMuted" style={s.cell}>
                {t('marks')}
              </AppText>
              <AppText variant="caption" color="textMuted" style={s.grade}>
                {t('grade')}
              </AppText>
            </View>
            {c.subjects.map(sub => {
              const r = sub.results.find(x => x.examId === col.examId)
              const score = !r
                ? '–'
                : r.absence
                  ? t(`exams:absence.${r.absence}`)
                  : r.marks == null
                    ? '–'
                    : r.maxMarks == null
                      ? formatNumber(r.marks)
                      : t('outOf', { marks: formatNumber(r.marks), max: formatNumber(r.maxMarks) })
              return (
                <View key={sub.subjectName} style={s.row} testID={`report-card-${col.examId}-${sub.subjectName}`}>
                  <AppText style={s.subject}>{sub.subjectName}</AppText>
                  <AppText style={s.cell}>{score}</AppText>
                  <AppText variant="subtitle" style={s.grade}>
                    {r?.grade ?? '–'}
                  </AppText>
                </View>
              )
            })}
            {total && (
              <View style={s.total} testID={`report-card-total-${col.examId}`}>
                <AppText variant="subtitle" style={s.flex}>
                  {t('total')}
                </AppText>
                {total.percent != null && <AppText variant="subtitle">{percent(total.percent)}</AppText>}
                {total.grade && <StatusChip tone="info" label={t('gradeOf', { grade: total.grade })} />}
                {total.passed != null && (
                  <StatusChip
                    tone={total.passed ? 'success' : 'danger'}
                    label={t(total.passed ? 'exams:passed' : 'exams:notPassed')}
                  />
                )}
              </View>
            )}
          </Card>
        )
      })}

      {c.attendance && (
        <Card testID="report-card-attendance">
          <AppText variant="subtitle" accessibilityRole="header">
            {t('attendance')}
          </AppText>
          <AppText>
            {t('attendanceDays', {
              present: formatNumber(c.attendance.presentDays),
              working: formatNumber(c.attendance.workingDays),
            })}
            {c.attendance.percent != null ? ` · ${percent(c.attendance.percent)}` : ''}
          </AppText>
        </Card>
      )}

      {c.coScholastic.length > 0 && (
        <Card testID="report-card-co-scholastic">
          <AppText variant="subtitle" accessibilityRole="header">
            {t('coScholastic')}
          </AppText>
          {c.coScholastic.map(a => (
            <View key={a.area} style={s.row}>
              <AppText style={s.flex}>{a.area}</AppText>
              <AppText variant="subtitle">{a.grade ?? '–'}</AppText>
            </View>
          ))}
        </Card>
      )}

      {c.remark ? (
        <Card testID="report-card-remark">
          <AppText variant="subtitle" accessibilityRole="header">
            {t('remark')}
          </AppText>
          <AppText>{c.remark}</AppText>
        </Card>
      ) : null}

      {c.promotion && (
        <Card testID="report-card-promotion">
          <AppText variant="subtitle" accessibilityRole="header">
            {t('promotion')}
          </AppText>
          <View style={s.chips}>
            <StatusChip
              tone={DECISION_TONE[c.promotion.decision] ?? 'neutral'}
              label={t(`decision.${c.promotion.decision}`)}
            />
          </View>
          {c.promotion.note ? <AppText color="textMuted">{c.promotion.note}</AppText> : null}
        </Card>
      )}

      <AppText variant="caption" color="textMuted">
        {t('issuedOn', { date: formatDate(c.issuedAt), version: c.version })}
      </AppText>
    </>
  )
}

const useStyles = makeStyles(t => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingVertical: t.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: t.colors.border,
  },
  total: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingTop: t.spacing.sm,
    borderTopWidth: 2,
    borderTopColor: t.colors.border,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  subject: { flex: 2 },
  cell: { flex: 1.5 },
  grade: { flex: 1, textAlign: 'right' },
  flex: { flex: 1 },
}))
