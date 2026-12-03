// Full text of one announcement for a recipient: title, body, school, who it is for, author and when it was sent.
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { formatDate } from '@/shared/i18n'
import { useCurrentContext } from '@/shared/permissions'
import { AppText, Banner, Card, ErrorState, LoadingSkeleton, Screen } from '@/shared/ui'
import { useAnnouncement, useMarkRead } from '../hooks'

export function AnnouncementScreen({ id }: { id: string }) {
  const { t } = useTranslation('notifications')
  const query = useAnnouncement(id)
  const { contexts, children } = useCurrentContext()
  const markRead = useMarkRead()
  const a = query.data

  // Opened from a push or a link: mark its notification read here too
  const unreadId = a && !a.readAt ? a.notificationId : null
  const { mutate } = markRead
  useEffect(() => {
    if (unreadId) mutate(unreadId)
  }, [unreadId, mutate])

  if (query.isPending) return <LoadingSkeleton lines={6} />
  if (!a) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />
  // The response has no school name: take it from /me, else from a child at that school
  const school =
    contexts.find(c => c.schoolId === a.schoolId)?.schoolName ??
    children.find(c => c.schoolId === a.schoolId)?.schoolName
  const meta = [school, a.author, formatDate(a.sentAt, { dateStyle: 'medium', timeStyle: 'short' })]

  return (
    <Screen refreshing={query.isRefetching} onRefresh={() => void query.refetch()}>
      {a.emergency ? (
        <Banner tone="danger" testID="announcement-emergency">
          {t('emergencyBanner')}
        </Banner>
      ) : null}
      <AppText variant="title" accessibilityRole="header">
        {a.title}
      </AppText>
      <AppText variant="caption" color="textMuted" testID="announcement-meta">
        {meta.filter(Boolean).join(' · ')}
      </AppText>
      {a.for ? (
        <AppText variant="caption" color="textMuted" testID="announcement-for">
          {a.for}
        </AppText>
      ) : null}
      <Card>
        <AppText selectable>{a.body}</AppText>
      </Card>
    </Screen>
  )
}
