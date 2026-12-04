// Parent notifications: absence alerts, leave decisions, exam results, calendar events and announcements; tap marks read, an
// absence opens that child on Home, exam results the child's Results, a report card that card, a calendar event the
// Calendar tab (for a child of that school), an announcement its full text, a paper consent that child's Consent and a
// correction decision that child's correction requests.
import { useCallback, type ComponentProps } from 'react'
import { FlatList, View } from 'react-native'
import { router } from 'expo-router'
import type { Feather } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { formatDate } from '@/shared/i18n'
import { useCurrentContext } from '@/shared/permissions'
import { makeStyles } from '@/shared/theme'
import { EmptyState, ErrorState, ListItem, LoadingSkeleton, Screen, StatusChip } from '@/shared/ui'
import type { AppNotification } from '../api'
import { useMarkRead, useNotifications } from '../hooks'

// Each kind has its own icon; unknown kinds get the bell
const ICONS: Record<string, ComponentProps<typeof Feather>['name']> = {
  absence: 'user-x',
  leave_decision: 'calendar',
  announcement: 'volume-2',
  exam_results: 'award',
  report_card: 'file-text',
  consent_recorded: 'shield',
  profile_correction: 'edit-3',
}
// Calendar notices: icon and chip per change
const CALENDAR = {
  new: { icon: 'calendar', tone: 'info', label: 'calendarNew' },
  changed: { icon: 'clock', tone: 'warning', label: 'calendarChanged' },
  cancelled: { icon: 'x-circle', tone: 'danger', label: 'calendarCancelled' },
} as const
const calendarOf = (n: AppNotification) =>
  n.kind === 'calendar_event' && n.data?.change ? CALENDAR[n.data.change] : undefined
const iconOf = (n: AppNotification) =>
  n.data?.emergency ? 'alert-triangle' : (calendarOf(n)?.icon ?? ICONS[n.kind] ?? 'bell')

// Announcements carry their full text in body: show who it is for and the start of it
const PREVIEW = 120
const subtitleOf = (n: AppNotification) => {
  const body = n.body.length > PREVIEW ? `${n.body.slice(0, PREVIEW)}…` : n.body
  const when = formatDate(n.createdAt, { dateStyle: 'medium', timeStyle: 'short' })
  return [n.data?.for, body, when].filter(Boolean).join(' · ')
}

export function NotificationsScreen() {
  const { t } = useTranslation('notifications')
  const s = useStyles()
  const query = useNotifications()
  const markRead = useMarkRead()
  const { children, selectChild } = useCurrentContext()

  const open = useCallback(
    (n: AppNotification) => {
      if (!n.readAt) markRead.mutate(n.id)
      const studentId = n.data?.studentId
      if (n.kind === 'absence' && studentId && children.some(c => c.studentId === studentId)) {
        selectChild(studentId)
        router.navigate('/')
      }
      // Exam results open that child's Results screen
      if (n.kind === 'exam_results' && studentId && children.some(c => c.studentId === studentId))
        router.push({ pathname: '/results/[studentId]', params: { studentId } })
      // A report card notice opens that card
      if (n.kind === 'report_card' && studentId && children.some(c => c.studentId === studentId))
        router.push({
          pathname: '/report-card/[studentId]',
          params: n.data?.cardId ? { studentId, cardId: n.data.cardId } : { studentId },
        })
      // A paper consent recorded by staff opens Consent; a correction decision opens the child's requests
      if (n.kind === 'consent_recorded' && studentId && children.some(c => c.studentId === studentId))
        router.push({ pathname: '/child/[studentId]/consent', params: { studentId } })
      if (n.kind === 'profile_correction' && studentId && children.some(c => c.studentId === studentId))
        router.push({ pathname: '/child/[studentId]/correction', params: { studentId } })
      // A calendar notice opens the Calendar tab with a child of that school selected
      if (n.kind === 'calendar_event') {
        const child = children.find(c => c.schoolId === n.data?.schoolId)
        if (child) selectChild(child.studentId)
        router.navigate('/calendar')
      }
      const announcementId = n.data?.announcementId
      if (n.kind === 'announcement' && announcementId)
        router.push({ pathname: '/announcement/[id]', params: { id: announcementId } })
    },
    [markRead, children, selectChild],
  )

  if (query.isPending) return <LoadingSkeleton lines={5} />
  if (!query.data) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />

  return (
    <Screen scroll={false} padded={false}>
      <FlatList
        testID="notifications-list"
        data={query.data}
        keyExtractor={n => n.id}
        contentContainerStyle={s.list}
        ItemSeparatorComponent={() => <View style={s.gap} />}
        refreshing={query.isRefetching}
        onRefresh={() => void query.refetch()}
        ListEmptyComponent={<EmptyState icon="bell" title={t('empty')} body={t('emptyBody')} />}
        renderItem={({ item }) => {
          const cal = calendarOf(item)
          return (
            <ListItem
              testID={`notification-${item.id}`}
              icon={iconOf(item)}
              iconColor={item.data?.emergency ? 'danger' : 'textMuted'}
              title={item.title}
              subtitle={subtitleOf(item)}
              trailing={
                <View style={s.chips}>
                  {item.data?.emergency ? <StatusChip tone="danger" label={t('emergency')} /> : null}
                  {cal ? (
                    <StatusChip tone={cal.tone} label={t(cal.label)} testID={`notification-${item.id}-change`} />
                  ) : null}
                  {item.readAt ? null : <StatusChip tone="info" label={t('unread')} />}
                </View>
              }
              onPress={() => open(item)}
            />
          )
        }}
      />
    </Screen>
  )
}

const useStyles = makeStyles(t => ({
  list: { padding: t.spacing.lg, width: '100%', maxWidth: t.layout.maxContentWidth, alignSelf: 'center' },
  gap: { height: t.spacing.md },
  chips: { gap: t.spacing.xs, alignItems: 'flex-end' },
}))
