// Surface container; pressable when onPress is given.
import type { ReactNode } from 'react'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import { makeStyles } from '@/shared/theme'

type Props = {
  children: ReactNode
  onPress?: () => void
  accessibilityLabel?: string
  style?: StyleProp<ViewStyle>
  testID?: string
}

export function Card({ children, onPress, accessibilityLabel, style, testID }: Props) {
  const s = useStyles()
  if (!onPress)
    return (
      <View style={[s.card, style]} testID={testID}>
        {children}
      </View>
    )
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [s.card, pressed && s.pressed, style]}
    >
      {children}
    </Pressable>
  )
}

const useStyles = makeStyles(t => ({
  card: {
    gap: t.spacing.sm,
    padding: t.spacing.lg,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.lg,
    borderWidth: 1,
    borderColor: t.colors.border,
  },
  pressed: { backgroundColor: t.colors.surfaceMuted },
}))
