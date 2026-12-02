// Offline notice, this person's waiting writes, and unsent items that belong to another user.
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { makeStyles } from '@/shared/theme'
import { Banner } from '@/shared/ui'
import { useIsOffline, useOutbox } from '../hooks'

export function OfflineBanner() {
  const { t } = useTranslation()
  const s = useStyles()
  const offline = useIsOffline()
  const { pending, otherOwners } = useOutbox()
  if (!offline && pending.length === 0 && otherOwners === 0) return null
  return (
    <View style={s.stack}>
      {offline && <Banner tone="neutral">{t('offline:offline')}</Banner>}
      {pending.length > 0 && (
        <Banner tone="warning" testID="outbox-pending">
          {t('offline:pendingCount', { count: pending.length })}
        </Banner>
      )}
      {otherOwners > 0 && (
        <Banner tone="info" testID="outbox-other-owners">
          {t('offline:otherOwners', { count: otherOwners })}
        </Banner>
      )}
    </View>
  )
}

const useStyles = makeStyles(t => ({ stack: { gap: t.spacing.sm } }))
