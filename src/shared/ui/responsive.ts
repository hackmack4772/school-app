// Breakpoints from the window size: small phones (360 dp) to tablets.
import { useWindowDimensions } from 'react-native'
import { breakpoints } from '@/shared/theme'

export function useBreakpoint() {
  const { width, fontScale } = useWindowDimensions()
  const isTablet = width >= breakpoints.tablet
  return { width, fontScale, isSmall: width < breakpoints.small, isTablet, columns: isTablet ? 2 : 1 }
}
