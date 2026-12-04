// Typed app config; Expo inlines EXPO_PUBLIC_* at build time, so each is read by its full name.
import { z } from 'zod'
import { Platform } from 'react-native'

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

// Phones reach the local stack over LAN. The local browser uses the loopback issuer advertised by Keycloak.
const localWeb = Platform.OS === 'web' && __DEV__ && globalThis.location?.hostname === 'localhost'
export const env = {
  apiUrl: `${(localWeb ? 'http://localhost:3000' : parsed.data.EXPO_PUBLIC_API_URL).replace(/\/$/, '')}/api/v1`,
  oidcIssuer: localWeb ? 'http://localhost:8080/realms/school' : parsed.data.EXPO_PUBLIC_OIDC_ISSUER,
  oidcClientId: parsed.data.EXPO_PUBLIC_OIDC_CLIENT_ID,
}
