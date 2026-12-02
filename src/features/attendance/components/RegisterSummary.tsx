// Register header: date, counts, pending badge and the "saved on phone" notice.
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { formatDate, formatNumber } from '@/shared/i18n'
import { OfflineBanner } from '@/shared/offline'
import { makeStyles } from '@/shared/theme'
import { AppText, Banner, Button, StatusChip } from '@/shared/ui'
import type { Mark } from '../api'

type Props = { date: string; marks: Mark[]; pending: boolean; saved: boolean; onAllPresent: () => void }

export function RegisterSummary({ date, marks, pending, saved, onAllPresent }: Props) {
  const { t } = useTranslation('attendance')
  const s = useStyles()
  const count = (st: Mark['status']) => formatNumber(marks.filter(m => m.status === st).length)
  return (
    <View style={s.wrap}>
      <OfflineBanner />
      <View style={s.row}>
        <AppText variant="subtitle">{formatDate(date, { dateStyle: 'full' })}</AppText>
        {pending && <StatusChip tone="warning" label={t('pending')} testID="register-pending" />}
      </View>
      {saved && pending && (
        <Banner tone="info" testID="saved-offline">
          {t('savedOffline')}
        </Banner>
      )}
      <AppText color="textMuted">
        {t('summary', {
          present: count('present'),
          absent: count('absent'),
          late: count('late'),
          leave: count('leave'),
        })}
      </AppText>
      <Button kind="secondary" label={t('allPresent')} onPress={onAllPresent} />
    </View>
  )
}

const useStyles = makeStyles(t => ({
  wrap: { gap: t.spacing.md, paddingBottom: t.spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.spacing.sm },
}))
