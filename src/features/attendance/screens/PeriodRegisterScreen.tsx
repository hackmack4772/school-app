// Mark one lesson's register (period mode); same roster, statuses and offline save as the daily register.
import { useCallback } from 'react'
import { FlatList, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { formatDate } from '@/shared/i18n'
import { useCurrentContext } from '@/shared/permissions'
import { makeStyles } from '@/shared/theme'
import {
  AppText,
  Banner,
  Button,
  Card,
  ErrorState,
  LoadingSkeleton,
  Screen,
  StatusChip,
  useBreakpoint,
} from '@/shared/ui'
import type { Mark, PeriodRegister, RegisterStudent } from '../api'
import { MarkRow } from '../components/MarkRow'
import { RegisterSummary } from '../components/RegisterSummary'
import { usePeriodPendingMarks, usePeriodRegisterQuery, useRegister, useSavePeriodAttendance } from '../hooks'

const NO_STUDENTS: RegisterStudent[] = []

type Props = { date: string; periodId: string; groupId: string }

export function PeriodRegisterScreen({ date, periodId, groupId }: Props) {
  const { t } = useTranslation()
  const s = useStyles()
  const { columns } = useBreakpoint()
  const schoolId = useCurrentContext().current?.schoolId ?? null
  const query = usePeriodRegisterQuery(schoolId, date, periodId, groupId)
  const pendingMarks = usePeriodPendingMarks(date, periodId, groupId)
  const register = useRegister(query.data?.students ?? NO_STUDENTS, pendingMarks)
  const { save, saving, saved } = useSavePeriodAttendance(schoolId, date, periodId, groupId, !!pendingMarks)
  const locked = !!query.data?.locked
  const readOnly = locked || !query.data?.canMark

  const renderItem = useCallback(
    ({ item }: { item: RegisterStudent }) => (
      <MarkRow
        student={item}
        status={register.statusOf(item.studentId)}
        locked={readOnly}
        onChange={register.setStatus}
      />
    ),
    [register, readOnly],
  )

  if (query.isPending) return <LoadingSkeleton lines={6} />
  // A failed refresh (e.g. offline) keeps showing the last register we have
  if (!query.data) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />
  const lesson = query.data

  return (
    <Screen
      scroll={false}
      padded={false}
      footer={
        readOnly ? undefined : (
          <Button
            testID="save-period-register"
            label={t('common:save')}
            busy={saving}
            onPress={() =>
              void save(
                withCodes(register.list, lesson.students),
                `${t('attendance:title')} · ${lesson.subjectName} · ${groupLabel(lesson)} · ${lesson.date}`,
              )
            }
          />
        )
      }
    >
      <FlatList
        key={columns} // numColumns cannot change on the fly
        data={lesson.students}
        keyExtractor={st => st.studentId}
        numColumns={columns}
        renderItem={renderItem}
        contentContainerStyle={s.list}
        columnWrapperStyle={columns > 1 ? s.columns : undefined}
        ItemSeparatorComponent={() => <View style={s.gap} />}
        ListHeaderComponent={
          <View style={s.header}>
            <LessonHeader lesson={lesson} />
            {!locked && !lesson.canMark && (
              <Banner tone="info" testID="period-cannot-mark">
                {t(cannotMarkKey(lesson))}
              </Banner>
            )}
            <RegisterSummary
              date={lesson.date}
              submittedAt={lesson.markedAt}
              marks={register.list}
              pending={!!pendingMarks}
              saved={saved}
              locked={locked}
              readOnly={readOnly}
              onAllPresent={register.allPresent}
            />
          </View>
        }
      />
    </Screen>
  )
}

// Subject, class / group, time, room and "Substituting for ..."
function LessonHeader({ lesson }: { lesson: PeriodRegister }) {
  const { t } = useTranslation('attendance')
  const s = useStyles()
  const time = `${formatTime(lesson.startsAt)} – ${formatTime(lesson.endsAt)}`
  const room = lesson.roomName ? t('periodRoom', { name: lesson.roomName }) : ''
  const original = lesson.teachers[0] // the lesson's own teacher, covered by the substitute
  return (
    <Card testID="period-lesson">
      <View style={s.row}>
        <AppText variant="subtitle" accessibilityRole="header">
          {lesson.subjectName}
        </AppText>
        {lesson.substitute && (
          <StatusChip
            testID="period-substitute"
            tone="info"
            label={t('substituteTag', { name: lesson.substitute.displayName ?? '' })}
          />
        )}
      </View>
      <AppText color="textMuted">
        {[groupLabel(lesson), t('periodLabel', { label: lesson.periodLabel }), time, room].filter(Boolean).join(' · ')}
      </AppText>
      {lesson.substitute && original?.displayName && (
        <AppText testID="period-substituting-for">{t('substitutingFor', { name: original.displayName })}</AppText>
      )}
      {lesson.markedBy?.displayName && (
        <AppText color="textMuted" testID="period-marked-by">
          {t('markedBy', { name: lesson.markedBy.displayName })}
        </AppText>
      )}
    </Card>
  )
}

// Why a lesson that is not locked cannot be marked now
const cannotMarkKey = (l: PeriodRegister) =>
  !l.periodMode ? 'attendance:periodDailyMode' : !l.open ? 'attendance:periodNotOpen' : 'attendance:periodNotYours'

// A status left as the server had it keeps its reason code; a changed status drops it
const withCodes = (marks: Mark[], students: RegisterStudent[]): Mark[] =>
  marks.map(m => {
    const st = students.find(x => x.studentId === m.studentId)
    return st?.code && st.status === m.status ? { ...m, code: st.code } : m
  })

// "9-B" for the section's own group, "9-B · French" for an elective group
const groupLabel = (l: PeriodRegister) =>
  l.groupName && l.groupName !== l.sectionName ? `${l.sectionName} · ${l.groupName}` : l.sectionName

// 'HH:mm' in the current language's clock style
const formatTime = (hm: string) => {
  const [h, m] = hm.split(':').map(Number)
  return formatDate(new Date(2026, 0, 1, h, m), { timeStyle: 'short' })
}

const useStyles = makeStyles(t => ({
  list: { padding: t.spacing.lg, width: '100%', maxWidth: t.layout.maxContentWidth, alignSelf: 'center' },
  columns: { gap: t.spacing.md },
  gap: { height: t.spacing.md },
  header: { gap: t.spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.spacing.sm },
}))
