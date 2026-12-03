// Parent notifications: absence alerts, leave decisions, exam results and announcements; tap marks read, an absence opens that child
// on Home, exam results open the child's Results, a report card opens that card and an announcement opens its full text.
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
}
const iconOf = (n: AppNotification) => (n.data?.emergency ? 'alert-triangle' : (ICONS[n.kind] ?? 'bell'))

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
        renderItem={({ item }) => (
          <ListItem
            testID={`notification-${item.id}`}
            icon={iconOf(item)}
            iconColor={item.data?.emergency ? 'danger' : 'textMuted'}
            title={item.title}
            subtitle={subtitleOf(item)}
            trailing={
              <View style={s.chips}>
                {item.data?.emergency ? <StatusChip tone="danger" label={t('emergency')} /> : null}
                {item.readAt ? null : <StatusChip tone="info" label={t('unread')} />}
              </View>
            }
            onPress={() => open(item)}
          />
        )}
      />
    </Screen>
  )
}

const useStyles = makeStyles(t => ({
  list: { padding: t.spacing.lg, width: '100%', maxWidth: t.layout.maxContentWidth, alignSelf: 'center' },
  gap: { height: t.spacing.md },
  chips: { gap: t.spacing.xs, alignItems: 'flex-end' },
}))
