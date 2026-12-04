// Surface container; pressable when onPress is given.
import type { ReactNode } from 'react'
import { Pressable, type StyleProp, type ViewStyle } from 'react-native'
import { CardSurface } from './primitives/Card'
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
      <CardSurface style={[s.surface, style]} testID={testID}>
        {children}
      </CardSurface>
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
  surface: { backgroundColor: t.colors.glass, borderColor: t.colors.border },
  card: {
    gap: t.spacing.sm,
    padding: t.spacing.lg,
    backgroundColor: t.colors.glass,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: t.colors.border,
  },
  pressed: { backgroundColor: t.colors.surfaceMuted },
}))
