// Mark today's register for one section; saving works with no network. Two columns on tablets.
import { useCallback } from 'react'
import { FlatList, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { ApiError } from '@/shared/api'
import { useCurrentContext } from '@/shared/permissions'
import { makeStyles } from '@/shared/theme'
import { Button, EmptyState, ErrorState, LoadingSkeleton, Screen, useBreakpoint } from '@/shared/ui'
import type { RegisterStudent } from '../api'
import { MarkRow } from '../components/MarkRow'
import { RegisterSummary } from '../components/RegisterSummary'
import { today, usePendingMarks, useRegister, useRegisterQuery, useSaveAttendance } from '../hooks'

const NO_STUDENTS: RegisterStudent[] = []

export function AttendanceRegisterScreen({ sectionId }: { sectionId: string }) {
  const { t } = useTranslation()
  const s = useStyles()
  const { columns } = useBreakpoint()
  const schoolId = useCurrentContext().current?.schoolId ?? null
  const date = today()
  const query = useRegisterQuery(schoolId, sectionId, date)
  const pendingMarks = usePendingMarks(sectionId, date)
  const register = useRegister(query.data?.students ?? NO_STUDENTS, pendingMarks)
  const { save, saving, saved } = useSaveAttendance(schoolId, sectionId, date, !!pendingMarks)
  const locked = !!query.data?.locked

  const renderItem = useCallback(
    ({ item }: { item: RegisterStudent }) => (
      <MarkRow
        student={item}
        status={register.statusOf(item.studentId)}
        locked={locked}
        onChange={register.setStatus}
      />
    ),
    [register, locked],
  )

  if (query.isPending) return <LoadingSkeleton lines={6} />
  // Period mode: the day comes from the lessons, each marked from Home (409 period-mode or the register's flag)
  if (query.data?.markingMode === 'period' || isPeriodMode(query.error))
    return <EmptyState icon="clock" title={t('attendance:periodModeTitle')} body={t('attendance:periodModeBody')} />
  // A failed refresh (e.g. offline) keeps showing the last register we have
  if (!query.data) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />

  return (
    <Screen
      scroll={false}
      padded={false}
      footer={
        // A locked register has no save: corrections go through the office
        locked ? undefined : (
          <Button
            testID="save-register"
            label={t('common:save')}
            busy={saving}
            onPress={() => void save(register.list, `${t('attendance:title')} · ${query.data.sectionName} · ${date}`)}
          />
        )
      }
    >
      <FlatList
        key={columns} // numColumns cannot change on the fly
        data={query.data.students}
        keyExtractor={st => st.studentId}
        numColumns={columns}
        renderItem={renderItem}
        contentContainerStyle={s.list}
        columnWrapperStyle={columns > 1 ? s.columns : undefined}
        ItemSeparatorComponent={() => <View style={s.gap} />}
        ListHeaderComponent={
          <RegisterSummary
            date={date}
            submittedAt={query.data.submittedAt}
            marks={register.list}
            pending={!!pendingMarks}
            saved={saved}
            locked={locked}
            onAllPresent={register.allPresent}
          />
        }
      />
    </Screen>
  )
}

const isPeriodMode = (e: unknown) => e instanceof ApiError && e.code === 'period-mode'

const useStyles = makeStyles(t => ({
  list: { padding: t.spacing.lg, width: '100%', maxWidth: t.layout.maxContentWidth, alignSelf: 'center' },
  columns: { gap: t.spacing.md },
  gap: { height: t.spacing.md },
}))
