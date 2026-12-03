// Dates and numbers through Intl in the current language (never hand-formatted).
import i18n from 'i18next'

// Urdu keeps the digits 0-9 that school offices write (plain ur-IN would give ۰-۹), same as the web app
const locale = () => (i18n.language === 'hi' ? 'hi-IN' : i18n.language === 'ur' ? 'ur-IN-u-nu-latn' : 'en-IN')

// 'YYYY-MM-DD' is read as a local calendar day, not UTC midnight
export function formatDate(value: string | Date, options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' }) {
  const d =
    typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value)
  return new Intl.DateTimeFormat(locale(), options).format(d)
}

export function formatNumber(value: number, options?: Intl.NumberFormatOptions) {
  return new Intl.NumberFormat(locale(), options).format(value)
}
