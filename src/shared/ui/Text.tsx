// Text with a typography variant and a colour token; scales with the user's font size and the language's line height.
import { Text as RNText, type TextProps } from 'react-native'
import { useTranslation } from 'react-i18next'
import { typographyFor, useTheme, type Colors, type TypographyVariant } from '@/shared/theme'

type Props = TextProps & { variant?: TypographyVariant; color?: keyof Colors }

export function AppText({ variant = 'body', color = 'text', style, ...rest }: Props) {
  const t = useTheme()
  const { i18n } = useTranslation()
  return (
    <RNText
      maxFontSizeMultiplier={2}
      style={[typographyFor(variant, i18n.language), { color: t.colors[color] }, style]}
      {...rest}
    />
  )
}
