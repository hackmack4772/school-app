// Mark today's register for one section; saving works with no network. Two columns on tablets.
import { useCallback } from 'react'
import { FlatList, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useCurrentContext } from '@/shared/permissions'
import { makeStyles } from '@/shared/theme'
import { Button, ErrorState, LoadingSkeleton, Screen, useBreakpoint } from '@/shared/ui'
import type { RosterStudent } from '../api'
import { MarkRow } from '../components/MarkRow'
import { RegisterSummary } from '../components/RegisterSummary'
import { today, useRegister, useRoster, useSaveAttendance } from '../hooks'

export function AttendanceRegisterScreen({ sectionId }: { sectionId: string }) {
  const { t } = useTranslation()
  const s = useStyles()
  const { columns } = useBreakpoint()
  const schoolId = useCurrentContext().current?.schoolId ?? null
  const date = today()
  const roster = useRoster(schoolId, sectionId, date)
  const students = roster.data ?? []
  const register = useRegister(students.map(st => st.studentId))
  const { save, saving, saved, pending } = useSaveAttendance(schoolId, sectionId, date)

  const renderItem = useCallback(
    ({ item }: { item: RosterStudent }) => (
      <MarkRow student={item} status={register.statusOf(item.studentId)} onChange={register.setStatus} />
    ),
    [register],
  )

  if (roster.isPending) return <LoadingSkeleton lines={6} />
  if (roster.isError) return <ErrorState error={roster.error} onRetry={() => void roster.refetch()} />

  return (
    <Screen
      scroll={false}
      padded={false}
      footer={
        <Button
          testID="save-register"
          label={t('common:save')}
          busy={saving}
          onPress={() => void save(register.list, `${t('attendance:title')} · ${date}`)}
        />
      }
    >
      <FlatList
        key={columns} // numColumns cannot change on the fly
        data={students}
        keyExtractor={st => st.studentId}
        numColumns={columns}
        renderItem={renderItem}
        contentContainerStyle={s.list}
        columnWrapperStyle={columns > 1 ? s.columns : undefined}
        ItemSeparatorComponent={() => <View style={s.gap} />}
        ListHeaderComponent={
          <RegisterSummary
            date={date}
            marks={register.list}
            pending={pending}
            saved={saved}
            onAllPresent={register.allPresent}
          />
        }
      />
    </Screen>
  )
}

const useStyles = makeStyles(t => ({
  list: { padding: t.spacing.lg, width: '100%', maxWidth: t.layout.maxContentWidth, alignSelf: 'center' },
  columns: { gap: t.spacing.md },
  gap: { height: t.spacing.md },
}))
