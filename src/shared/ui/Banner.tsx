// Inline message box (info / warning / danger) at the top of a screen.
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { makeStyles, useTheme } from '@/shared/theme'
import type { Tone } from './StatusChip'
import { AppText } from './Text'

export function Banner({ children, tone = 'info', testID }: { children: ReactNode; tone?: Tone; testID?: string }) {
  const s = useStyles()
  const t = useTheme()
  const fg = tone === 'neutral' ? t.colors.textMuted : t.colors[tone]
  const bg = tone === 'neutral' ? t.colors.surfaceMuted : t.colors[`${tone}Soft`]
  return (
    <View testID={testID} style={[s.banner, { backgroundColor: bg, borderColor: fg }]} accessibilityRole="alert">
      <AppText style={{ color: fg }}>{children}</AppText>
    </View>
  )
}

const useStyles = makeStyles(t => ({
  banner: { padding: t.spacing.md, borderRadius: t.radius.md, borderWidth: 1 },
}))
