// i18next: one JSON per language, each top-level key is a namespace (common, auth, layout, attendance, ...).
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { DevSettings, I18nManager, Platform } from 'react-native'
import { getLocales } from 'expo-localization'
import * as Updates from 'expo-updates'
import AsyncStorage from '@react-native-async-storage/async-storage'
import en from './locales/en.json'
import hi from './locales/hi.json'
import ur from './locales/ur.json'

export const languages = [
  { code: 'en', label: 'English', rtl: false },
  { code: 'hi', label: 'हिन्दी', rtl: false },
  { code: 'ur', label: 'اردو', rtl: true },
] as const
export type Language = (typeof languages)[number]['code']
export const namespaces = Object.keys(en) as (keyof typeof en)[]

const LANGUAGE_KEY = 'settings.language'
export const isLanguage = (l?: string | null): l is Language => languages.some(x => x.code === l)
const deviceLanguage = getLocales()[0]?.languageCode

void i18n.use(initReactI18next).init({
  resources: { en, hi, ur },
  lng: isLanguage(deviceLanguage) ? deviceLanguage : 'en',
  fallbackLng: 'en',
  ns: namespaces,
  defaultNS: 'common',
  interpolation: { escapeValue: false }, // React already escapes
})

// Apply the saved choice once storage is read (the device language is used until then)
export async function restoreLanguage() {
  const saved = await AsyncStorage.getItem(LANGUAGE_KEY).catch(() => null)
  if (isLanguage(saved) && saved !== i18n.language) await i18n.changeLanguage(saved)
  applyDirection(i18n.language as Language)
}

// Returns true when the layout direction changed and the app must restart to apply it
export async function setLanguage(lang: Language): Promise<boolean> {
  await i18n.changeLanguage(lang)
  await AsyncStorage.setItem(LANGUAGE_KEY, lang).catch(() => {})
  return applyDirection(lang)
}

export const isRTL = (lang: string) => languages.some(l => l.code === lang && l.rtl)

function applyDirection(lang: Language): boolean {
  const rtl = isRTL(lang)
  if (Platform.OS === 'web') {
    if (typeof document !== 'undefined') document.documentElement.dir = rtl ? 'rtl' : 'ltr'
    return false
  }
  if (I18nManager.isRTL === rtl) return false
  I18nManager.allowRTL(rtl)
  I18nManager.forceRTL(rtl)
  return true
}

// Native RTL only switches after a JS reload; if reload is unavailable it applies on the next launch
export async function restartApp() {
  try {
    await Updates.reloadAsync()
  } catch {
    if (__DEV__) DevSettings.reload()
  }
}

export { formatDate, formatNumber } from './format'
export default i18n
