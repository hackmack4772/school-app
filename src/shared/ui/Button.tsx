// Primary / secondary / danger button with a 44pt minimum target and a busy state.
import { ActivityIndicator, Pressable } from 'react-native'
import { makeStyles, useTheme } from '@/shared/theme'
import { AppText } from './Text'

type Props = {
  label: string
  onPress: () => void
  kind?: 'primary' | 'secondary' | 'danger'
  disabled?: boolean
  busy?: boolean
  accessibilityHint?: string
  testID?: string
}

export function Button({ label, onPress, kind = 'primary', disabled, busy, accessibilityHint, testID }: Props) {
  const s = useStyles()
  const t = useTheme()
  const filled = kind !== 'secondary'
  const fg = filled ? t.colors.onPrimary : t.colors.primary
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }}
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [s.base, s[kind], (disabled || pressed) && s.dim]}
    >
      {busy ? (
        <ActivityIndicator color={fg} />
      ) : (
        <AppText variant="subtitle" style={{ color: fg }}>
          {label}
        </AppText>
      )}
    </Pressable>
  )
}

const useStyles = makeStyles(t => ({
  base: {
    minHeight: t.touch.min,
    paddingHorizontal: t.spacing.lg,
    paddingVertical: t.spacing.sm,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { backgroundColor: t.colors.primary },
  danger: { backgroundColor: t.colors.danger },
  secondary: { backgroundColor: t.colors.glass, borderWidth: 1, borderColor: t.colors.border },
  dim: { opacity: 0.6 },
}))
