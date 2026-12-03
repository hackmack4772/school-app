// Teacher Messages tab: announcements they sent with status and read count, the ones still on the phone, and New.
import { FlatList, View } from 'react-native'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { formatDate, formatNumber } from '@/shared/i18n'
import { OfflineBanner } from '@/shared/offline'
import { useCurrentContext } from '@/shared/permissions'
import { makeStyles } from '@/shared/theme'
import { Button, EmptyState, ErrorState, ListItem, LoadingSkeleton, Screen, StatusChip, type Tone } from '@/shared/ui'
import type { AnnouncementStatus, SentAnnouncement } from '../api'
import { useMyAnnouncements, usePendingAnnouncements } from '../hooks'

const tone: Record<AnnouncementStatus, Tone> = {
  pending_approval: 'warning',
  sent: 'success',
  rejected: 'danger',
  withdrawn: 'neutral',
}

export function AnnouncementsScreen() {
  const { t } = useTranslation('messages')
  const s = useStyles()
  const schoolId = useCurrentContext().current?.schoolId ?? null
  const query = useMyAnnouncements(schoolId)
  const pending = usePendingAnnouncements(schoolId)

  const subtitle = (a: SentAnnouncement) => {
    const when = formatDate(a.sentAt ?? a.createdAt, { dateStyle: 'medium', timeStyle: 'short' })
    const read =
      a.status === 'sent' ? t('readBy', { read: formatNumber(a.readCount), total: formatNumber(a.recipients) }) : null
    return [a.audience.label, when, read].filter(Boolean).join(' · ')
  }

  const header = (
    <View style={s.header}>
      <OfflineBanner />
      <Button testID="announcement-new" label={t('new')} onPress={() => router.push('/announcements/new')} />
      {pending.map(p => (
        <ListItem
          key={p.id}
          testID={`announcement-queued-${p.id}`}
          icon="volume-2"
          title={p.title}
          trailing={<StatusChip tone="warning" label={t('waiting')} />}
        />
      ))}
    </View>
  )

  if (query.isPending && schoolId) return <LoadingSkeleton lines={5} />
  if (query.isError && !query.data) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />

  return (
    <Screen scroll={false} padded={false}>
      <FlatList
        testID="announcements-list"
        data={query.data ?? []}
        keyExtractor={a => a.announcementId}
        contentContainerStyle={s.list}
        ItemSeparatorComponent={() => <View style={s.gap} />}
        refreshing={query.isRefetching}
        onRefresh={() => void query.refetch()}
        ListHeaderComponent={header}
        ListEmptyComponent={
          pending.length ? undefined : <EmptyState icon="volume-2" title={t('empty')} body={t('emptyBody')} />
        }
        renderItem={({ item }) => (
          <ListItem
            testID={`announcement-${item.announcementId}`}
            icon={item.emergency ? 'alert-triangle' : 'volume-2'}
            iconColor={item.emergency ? 'danger' : 'textMuted'}
            title={item.title}
            subtitle={subtitle(item)}
            trailing={
              <StatusChip
                testID={`announcement-status-${item.announcementId}`}
                tone={tone[item.status]}
                label={t(`status.${item.status}`)}
              />
            }
          />
        )}
      />
    </Screen>
  )
}

const useStyles = makeStyles(t => ({
  list: { padding: t.spacing.lg, width: '100%', maxWidth: t.layout.maxContentWidth, alignSelf: 'center' },
  header: { gap: t.spacing.md, marginBottom: t.spacing.md },
  gap: { height: t.spacing.md },
}))
