// Text with a typography variant and a colour token; scales with the user's font size.
import { Text as RNText, type TextProps } from 'react-native'
import { useTheme, type Colors, type TypographyVariant } from '@/shared/theme'

type Props = TextProps & { variant?: TypographyVariant; color?: keyof Colors }

export function AppText({ variant = 'body', color = 'text', style, ...rest }: Props) {
  const t = useTheme()
  return (
    <RNText maxFontSizeMultiplier={2} style={[t.typography[variant], { color: t.colors[color] }, style]} {...rest} />
  )
}
