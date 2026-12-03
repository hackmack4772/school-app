// Register header: date, submitted time, counts, pending badge, locked notice and the "saved on phone" notice.
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { formatDate, formatNumber } from '@/shared/i18n'
import { OfflineBanner } from '@/shared/offline'
import { makeStyles } from '@/shared/theme'
import { AppText, Banner, Button, StatusChip } from '@/shared/ui'
import type { Mark } from '../api'

type Props = {
  date: string
  submittedAt: string | null
  marks: Mark[]
  pending: boolean
  saved: boolean
  locked?: boolean
  readOnly?: boolean // can view but not mark (period register outside the caller's lessons or window)
  onAllPresent: () => void
}

export function RegisterSummary({ date, submittedAt, marks, pending, saved, locked, readOnly, onAllPresent }: Props) {
  const { t } = useTranslation('attendance')
  const s = useStyles()
  const count = (st: Mark['status']) => formatNumber(marks.filter(m => m.status === st).length)
  return (
    <View style={s.wrap}>
      <OfflineBanner />
      <View style={s.row}>
        <AppText variant="subtitle">{formatDate(date, { dateStyle: 'full' })}</AppText>
        {pending && <StatusChip tone="warning" label={t('pending')} testID="register-pending" />}
        {locked && <StatusChip tone="neutral" label={t('locked')} testID="register-locked" />}
      </View>
      {submittedAt && (
        <AppText color="textMuted" testID="submitted-at">
          {t('submittedAt', { time: formatDate(submittedAt, { dateStyle: 'medium', timeStyle: 'short' }) })}
        </AppText>
      )}
      {locked && (
        <Banner tone="info" testID="locked-notice">
          {t('lockedBody')}
        </Banner>
      )}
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
          halfDay: count('half_day'),
          leave: count('leave'),
          medicalLeave: count('medical_leave'),
          onDuty: count('on_duty'),
        })}
      </AppText>
      {!locked && !readOnly && <Button kind="secondary" label={t('allPresent')} onPress={onAllPresent} />}
    </View>
  )
}

const useStyles = makeStyles(t => ({
  wrap: { gap: t.spacing.md, paddingBottom: t.spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.spacing.sm },
}))
