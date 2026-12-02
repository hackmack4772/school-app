// Small coloured label; becomes a selectable radio chip when onPress is given.
import { Pressable, View } from 'react-native'
import { makeStyles, useTheme, type Colors } from '@/shared/theme'
import { AppText } from './Text'

export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger'
const toneColors: Record<Tone, { fg: keyof Colors; bg: keyof Colors }> = {
  neutral: { fg: 'textMuted', bg: 'surfaceMuted' },
  info: { fg: 'info', bg: 'infoSoft' },
  success: { fg: 'success', bg: 'successSoft' },
  warning: { fg: 'warning', bg: 'warningSoft' },
  danger: { fg: 'danger', bg: 'dangerSoft' },
}

type Props = {
  label: string
  tone?: Tone
  selected?: boolean
  onPress?: () => void
  accessibilityLabel?: string
  testID?: string
}

export function StatusChip({ label, tone = 'neutral', selected, onPress, accessibilityLabel, testID }: Props) {
  const s = useStyles()
  const t = useTheme()
  const c = toneColors[tone]
  if (!onPress)
    return (
      <View testID={testID} style={[s.chip, { backgroundColor: t.colors[c.bg], borderColor: t.colors[c.bg] }]}>
        <AppText variant="caption" style={{ color: t.colors[c.fg] }}>
          {label}
        </AppText>
      </View>
    )
  // Selected chips are filled with the tone colour; unselected ones are outlined
  const fill = selected ? t.colors[c.fg] : t.colors.surface
  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={[s.chip, s.touch, { backgroundColor: fill, borderColor: selected ? fill : t.colors.border }]}
    >
      <AppText variant="caption" style={{ color: selected ? t.colors.onPrimary : t.colors.text }}>
        {label}
      </AppText>
    </Pressable>
  )
}

const useStyles = makeStyles(t => ({
  chip: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.xs,
    borderRadius: t.radius.pill,
    borderWidth: 1,
  },
  touch: { minHeight: t.touch.min, minWidth: t.touch.min, alignItems: 'center' },
}))
