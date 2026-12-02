// A row with title, optional subtitle and trailing element; shows a chevron when tappable.
import type { ReactNode } from 'react'
import { I18nManager, Pressable, View } from 'react-native'
import { Feather } from '@expo/vector-icons'
import { makeStyles, useTheme } from '@/shared/theme'
import { AppText } from './Text'

type Props = {
  title: string
  subtitle?: string
  trailing?: ReactNode
  onPress?: () => void
  selected?: boolean
  testID?: string
}

export function ListItem({ title, subtitle, trailing, onPress, selected, testID }: Props) {
  const s = useStyles()
  const t = useTheme()
  return (
    <Pressable
      testID={testID}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={({ pressed }) => [s.row, (pressed || selected) && s.active]}
    >
      <View style={s.text}>
        <AppText variant="subtitle">{title}</AppText>
        {subtitle ? (
          <AppText variant="caption" color="textMuted">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {trailing}
      {onPress && (
        <Feather
          name={I18nManager.isRTL ? 'chevron-left' : 'chevron-right'}
          size={t.layout.iconSize}
          color={t.colors.textMuted}
        />
      )}
    </Pressable>
  )
}

const useStyles = makeStyles(t => ({
  row: {
    minHeight: t.touch.min + t.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    paddingVertical: t.spacing.md,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.md,
    borderWidth: 1,
    borderColor: t.colors.border,
  },
  active: { backgroundColor: t.colors.surfaceMuted },
  text: { flex: 1, gap: t.spacing.xs },
}))
