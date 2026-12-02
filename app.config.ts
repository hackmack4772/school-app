// App config per build variant (APP_VARIANT = development | preview | production, set by eas.json profiles).
import type { ConfigContext, ExpoConfig } from 'expo/config'

type Variant = 'development' | 'preview' | 'production'
const VARIANT = (process.env.APP_VARIANT ?? 'development') as Variant

// Different name, id and scheme per variant so all three can be installed side by side
const VARIANTS: Record<Variant, { name: string; id: string; scheme: string }> = {
  development: { name: 'School (Dev)', id: 'com.schoolplatform.app.dev', scheme: 'schoolapp-dev' },
  preview: { name: 'School (Preview)', id: 'com.schoolplatform.app.preview', scheme: 'schoolapp-preview' },
  production: { name: 'School', id: 'com.schoolplatform.app', scheme: 'schoolapp' },
}
const v = VARIANTS[VARIANT] ?? VARIANTS.development

// Filled in after `eas init` (see README); without it OTA updates and push tokens stay off
const EAS_PROJECT_ID = process.env.EAS_PROJECT_ID

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: v.name,
  slug: 'school-app',
  scheme: v.scheme,
  version: '1.0.0',
  orientation: 'default', // phones and tablets, portrait and landscape
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic', // light and dark mode
  runtimeVersion: { policy: 'fingerprint' },
  updates: EAS_PROJECT_ID ? { url: `https://u.expo.dev/${EAS_PROJECT_ID}` } : { enabled: false },
  ios: {
    supportsTablet: true,
    bundleIdentifier: v.id,
  },
  android: {
    package: v.id,
    allowBackup: false, // keep tokens and the offline queue out of cloud backups
    adaptiveIcon: {
      backgroundColor: '#E6F4FE',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    bundler: 'metro',
    output: 'single',
    favicon: './assets/favicon.png',
  },
  plugins: [
    ['expo-router', { asyncRoutes: { web: true } }], // web loads each route lazily
    'expo-secure-store',
    'expo-localization',
    ['expo-notifications', { color: '#1D4ED8' }],
    'expo-status-bar',
    'expo-web-browser',
    'expo-image',
  ],
  extra: {
    appVariant: VARIANT,
    eas: EAS_PROJECT_ID ? { projectId: EAS_PROJECT_ID } : undefined,
  },
})
