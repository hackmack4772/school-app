// Error reporting seam: today it logs; plug Sentry/GlitchTip in here without touching callers.
type Context = Record<string, unknown>

export function reportError(error: unknown, context: Context = {}): void {
  // TODO(monitoring): forward to the crash reporting SDK once one is chosen (no personal data in context)
  if (__DEV__) console.error('[reportError]', error, context)
}
