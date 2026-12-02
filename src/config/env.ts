// Typed app config; Expo inlines EXPO_PUBLIC_* at build time, so each is read by its full name.
import { z } from 'zod'

const Env = z.object({
  EXPO_PUBLIC_API_URL: z.url(),
  EXPO_PUBLIC_OIDC_ISSUER: z.url(),
  EXPO_PUBLIC_OIDC_CLIENT_ID: z.string().min(1),
})

const parsed = Env.safeParse({
  EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
  EXPO_PUBLIC_OIDC_ISSUER: process.env.EXPO_PUBLIC_OIDC_ISSUER,
  EXPO_PUBLIC_OIDC_CLIENT_ID: process.env.EXPO_PUBLIC_OIDC_CLIENT_ID,
})

// Fail at start-up with the exact variables to fix, not later with a confusing network error
if (!parsed.success) {
  const problems = parsed.error.issues.map(i => `  ${i.path.join('.')}: ${i.message}`).join('\n')
  throw new Error(
    `Invalid app configuration:\n${problems}\n` +
      'Local: copy .env.example to .env and restart `npx expo start -c`. ' +
      'EAS builds: set them as EAS environment variables for the profile (see README).',
  )
}

export const env = {
  apiUrl: `${parsed.data.EXPO_PUBLIC_API_URL.replace(/\/$/, '')}/api/v1`,
  oidcIssuer: parsed.data.EXPO_PUBLIC_OIDC_ISSUER,
  oidcClientId: parsed.data.EXPO_PUBLIC_OIDC_CLIENT_ID,
}
