// Upcoming school calendar (read only): next 90 days by month; holidays marked, cancelled events struck with the reason.
import { useMemo } from 'react'
import { SectionList, View } from 'react-native'
import { Feather } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { formatDate } from '@/shared/i18n'
import { useCurrentContext } from '@/shared/permissions'
import { makeStyles, useTheme } from '@/shared/theme'
import { AppText, EmptyState, ErrorState, LoadingSkeleton, Screen, StatusChip } from '@/shared/ui'
import type { CalendarEntry } from '../api'
import { groupByMonth, useCalendar } from '../hooks'

const day = (d: string) => formatDate(d, { weekday: 'short', day: 'numeric', month: 'short' })
// 'HH:MM' (or 'HH:MM:SS') on the event's day, in the app language
const time = (d: string, hhmm: string) => formatDate(new Date(`${d}T${hhmm.slice(0, 5)}:00`), { timeStyle: 'short' })

export function CalendarScreen() {
  const { t } = useTranslation('calendar')
  const s = useStyles()
  const query = useCalendar()
  const sections = useMemo(() => groupByMonth(query.data ?? []), [query.data])

  if (query.isPending) return <LoadingSkeleton lines={5} />
  if (!query.data) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />

  return (
    <Screen scroll={false} padded={false}>
      <SectionList
        testID="calendar-list"
        sections={sections}
        keyExtractor={e => (e.type === 'event' ? e.eventId : `holiday-${e.date}`)}
        contentContainerStyle={s.list}
        stickySectionHeadersEnabled={false}
        refreshing={query.isRefetching}
        onRefresh={() => void query.refetch()}
        renderSectionHeader={({ section }) => (
          <AppText variant="subtitle" accessibilityRole="header" testID={`calendar-month-${section.month}`}>
            {formatDate(`${section.month}-01`, { month: 'long', year: 'numeric' })}
          </AppText>
        )}
        renderItem={({ item }) => <EntryRow entry={item} />}
        ListEmptyComponent={<EmptyState icon="calendar" title={t('empty')} body={t('emptyBody')} />}
      />
    </Screen>
  )
}

function EntryRow({ entry }: { entry: CalendarEntry }) {
  const { t } = useTranslation('calendar')
  const s = useStyles()
  const theme = useTheme()
  const { role } = useCurrentContext()
  const names = role === 'parent' ? entry.children.map(c => c.displayName).join(', ') : ''
  const forLine = names ? (
    <AppText variant="caption" color="textMuted">
      {t('forChildren', { names })}
    </AppText>
  ) : null

  if (entry.type === 'holiday')
    return (
      <View style={[s.row, s.holiday]} testID={`calendar-holiday-${entry.date}`}>
        <Feather name="sun" size={theme.layout.iconSize} color={theme.colors.success} />
        <View style={s.text}>
          <AppText variant="subtitle">{entry.name}</AppText>
          <AppText variant="caption" color="textMuted">
            {`${day(entry.date)} · ${t('allDay')}`}
          </AppText>
          {forLine}
        </View>
        <StatusChip tone="success" label={t('holiday')} />
      </View>
    )

  const cancelled = entry.status === 'cancelled'
  const dates =
    entry.endsOn === entry.startsOn
      ? day(entry.startsOn)
      : t('range', { from: day(entry.startsOn), to: day(entry.endsOn) })
  const hours = !entry.startsAt
    ? t('allDay')
    : entry.endsAt
      ? t('range', { from: time(entry.startsOn, entry.startsAt), to: time(entry.endsOn, entry.endsAt) })
      : time(entry.startsOn, entry.startsAt)
  return (
    <View style={s.row} testID={`calendar-event-${entry.eventId}`}>
      <Feather name="calendar" size={theme.layout.iconSize} color={theme.colors.textMuted} />
      <View style={s.text}>
        <AppText
          variant="subtitle"
          testID={`calendar-title-${entry.eventId}`}
          style={cancelled ? s.struck : undefined}
          color={cancelled ? 'textMuted' : 'text'}
        >
          {entry.title}
        </AppText>
        <AppText variant="caption" color="textMuted">{`${dates} · ${hours}`}</AppText>
        {entry.location ? (
          <AppText variant="caption" color="textMuted">
            {entry.location}
          </AppText>
        ) : null}
        {forLine}
        {cancelled ? (
          <AppText variant="caption" color="danger" testID={`calendar-reason-${entry.eventId}`}>
            {entry.cancelledReason ? t('cancelledReason', { reason: entry.cancelledReason }) : t('cancelled')}
          </AppText>
        ) : null}
      </View>
      <StatusChip tone={cancelled ? 'neutral' : 'info'} label={t(`kinds.${entry.kind}`)} />
    </View>
  )
}

const useStyles = makeStyles(t => ({
  list: {
    padding: t.spacing.lg,
    gap: t.spacing.md,
    width: '100%',
    maxWidth: t.layout.maxContentWidth,
    alignSelf: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: t.spacing.md,
    padding: t.spacing.lg,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.md,
    borderWidth: 1,
    borderColor: t.colors.border,
  },
  holiday: { backgroundColor: t.colors.successSoft, borderColor: t.colors.successSoft },
  text: { flex: 1, gap: t.spacing.xs },
  struck: { textDecorationLine: 'line-through' },
}))
