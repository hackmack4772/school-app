// Adapted from React Native Reusables' NativeWind Separator.
import * as SeparatorPrimitive from '@rn-primitives/separator'
import { useTheme } from '@/shared/theme'

export function Separator() {
  const theme = useTheme()
  return (
    <SeparatorPrimitive.Root
      decorative
      orientation="horizontal"
      className="h-px w-full shrink-0"
      style={{ backgroundColor: theme.colors.border }}
    />
  )
}
