// One period: time and label at the start, subject and details beside it; the running period is highlighted.
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { makeStyles } from '@/shared/theme'
import { AppText, StatusChip } from '@/shared/ui'
import type { TimetableEntry } from '../api'
import { formatTime } from '../hooks'

type Props = { entry: TimetableEntry; details: string[]; current?: boolean; testID?: string }

export function PeriodRow({ entry, details, current, testID }: Props) {
  const { t } = useTranslation('timetable')
  const s = useStyles()
  const time = `${formatTime(entry.startsAt)} – ${formatTime(entry.endsAt)}`
  const detail = details.filter(Boolean).join(' · ')
  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={[current ? t('now') : '', time, entry.subjectName, detail].filter(Boolean).join(', ')}
      accessibilityState={{ selected: !!current }}
      style={[s.row, current && s.current]}
    >
      <View style={s.time}>
        <AppText variant="caption" color={current ? 'primary' : 'textMuted'}>
          {time}
        </AppText>
        <AppText variant="caption" color="textMuted">
          {t('period', { label: entry.periodLabel })}
        </AppText>
      </View>
      <View style={s.text}>
        <AppText variant="subtitle">{entry.subjectName}</AppText>
        {detail ? (
          <AppText variant="caption" color="textMuted">
            {detail}
          </AppText>
        ) : null}
      </View>
      {current && <StatusChip testID={testID && `${testID}-now`} tone="info" label={t('now')} />}
    </View>
  )
}

const useStyles = makeStyles(t => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.sm,
    borderRadius: t.radius.md,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surface,
  },
  current: { borderColor: t.colors.primary, backgroundColor: t.colors.infoSoft },
  time: { minWidth: t.touch.min * 2, gap: t.spacing.xs },
  text: { flex: 1, gap: t.spacing.xs },
}))
