// Welcome / sign-in: product name, tagline, language choice and "Sign in" (Keycloak, code + PKCE).
import { useState } from 'react'
import { View } from 'react-native'
import { Image } from 'expo-image'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/shared/auth'
import { LanguageSwitcher } from '@/shared/layout'
import { makeStyles } from '@/shared/theme'
import { AppText, Banner, Button, Screen } from '@/shared/ui'

const logo = require('../../../../assets/icon.png')

export function WelcomeScreen() {
  const { t } = useTranslation('auth')
  const s = useStyles()
  const { ready, signIn, expired } = useAuth()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  const onPress = async () => {
    setBusy(true)
    setFailed(false)
    try {
      if (!(await signIn())) setFailed(true)
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']}>
      <View style={s.hero}>
        <Image source={logo} style={s.logo} contentFit="contain" accessible={false} />
        <AppText variant="display" accessibilityRole="header">
          {t('common:appName')}
        </AppText>
        <AppText color="textMuted" style={s.center}>
          {t('tagline')}
        </AppText>
      </View>
      {expired && <Banner tone="warning">{t('sessionExpired')}</Banner>}
      {failed && <Banner tone="danger">{t('failed')}</Banner>}
      <Button
        testID="sign-in"
        label={t('signIn')}
        accessibilityHint={t('signInHint')}
        onPress={() => void onPress()}
        busy={busy}
        disabled={!ready}
      />
      <View style={s.language}>
        <AppText variant="caption" color="textMuted">
          {t('common:language')}
        </AppText>
        <LanguageSwitcher />
      </View>
    </Screen>
  )
}

const useStyles = makeStyles(t => ({
  hero: { alignItems: 'center', gap: t.spacing.md, paddingVertical: t.spacing.xxl },
  logo: { width: t.spacing.xxl * 3, height: t.spacing.xxl * 3, borderRadius: t.radius.lg },
  center: { textAlign: 'center' },
  language: { gap: t.spacing.sm, paddingTop: t.spacing.xl },
}))
