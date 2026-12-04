// A row with an optional leading icon, title, optional subtitle and trailing element; shows a chevron when tappable.
import type { ComponentProps, ReactNode } from 'react'
import { I18nManager, Pressable, View } from 'react-native'
import { Feather } from '@expo/vector-icons'
import { makeStyles, useTheme, type Colors } from '@/shared/theme'
import { AppText } from './Text'

type Props = {
  icon?: ComponentProps<typeof Feather>['name']
  iconColor?: keyof Colors
  title: string
  subtitle?: string
  trailing?: ReactNode
  onPress?: () => void
  selected?: boolean
  testID?: string
}

export function ListItem({
  icon,
  iconColor = 'textMuted',
  title,
  subtitle,
  trailing,
  onPress,
  selected,
  testID,
}: Props) {
  const s = useStyles()
  const t = useTheme()
  const content = (
    <>
      {icon ? (
        <Feather testID={testID && `${testID}-icon`} name={icon} size={t.layout.iconSize} color={t.colors[iconColor]} />
      ) : null}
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
    </>
  )
  if (!onPress)
    return (
      <View testID={testID} style={[s.row, selected && s.active]}>
        {content}
      </View>
    )
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={({ pressed }) => [s.row, (pressed || selected) && s.active]}
    >
      {content}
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
