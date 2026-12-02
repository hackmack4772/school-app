// Light/dark theme (system default, user choice persisted) plus the organisation's brand colour.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { StyleSheet, useColorScheme, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { buildTheme, type Theme } from './tokens'

export type ThemeMode = 'system' | 'light' | 'dark'
const MODE_KEY = 'settings.themeMode'

type ThemeValue = { theme: Theme; mode: ThemeMode; setMode: (m: ThemeMode) => void }
const ThemeContext = createContext<ThemeValue>({ theme: buildTheme(false), mode: 'system', setMode: () => {} })

export function ThemeProvider({ children, brandColor }: { children: ReactNode; brandColor?: string | null }) {
  const system = useColorScheme()
  const [mode, setModeState] = useState<ThemeMode>('system')

  useEffect(() => {
    AsyncStorage.getItem(MODE_KEY)
      .then(m => m && setModeState(m as ThemeMode))
      .catch(() => {})
  }, [])

  const value = useMemo(() => {
    const dark = mode === 'dark' || (mode === 'system' && system === 'dark')
    const setMode = (m: ThemeMode) => {
      setModeState(m)
      void AsyncStorage.setItem(MODE_KEY, m)
    }
    return { theme: buildTheme(dark, brandColor), mode, setMode }
  }, [mode, system, brandColor])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export const useTheme = () => useContext(ThemeContext).theme
export const useThemeMode = () => useContext(ThemeContext)

// Styles from tokens, rebuilt only when the theme changes: const useStyles = makeStyles(t => ({ ... }))
type Styles = Record<string, ViewStyle | TextStyle | ImageStyle>

export function makeStyles<const T extends Styles>(fn: (t: Theme) => T) {
  return () => {
    const theme = useTheme()
    return useMemo(() => StyleSheet.create(fn(theme)), [theme])
  }
}
