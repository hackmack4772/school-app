import { useState } from 'react'
import { TextInput, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Image } from 'expo-image'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/shared/auth'
import { LanguageSwitcher } from '@/shared/layout'
import { makeStyles } from '@/shared/theme'
import { AppText, Banner, Button, Screen } from '@/shared/ui'
import { SchoolBanner } from '@/shared/ui/SchoolBanner'

const logo = require('../../../../assets/chinar-mark.png')

export function WelcomeScreen() {
  const { t } = useTranslation('auth')
  const s = useStyles()
  const router = useRouter()
  const { ready, signIn, expired } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  const onPress = async () => {
    if (busy || !email.trim() || !password) return
    setBusy(true)
    setFailed(false)
    try {
      if (!(await signIn(email, password))) setFailed(true)
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']}>
      <View style={s.panel}>
        <SchoolBanner title={t('common:appName')} detail={t('tagline')}>
          <Image source={logo} style={s.logo} contentFit="contain" accessible={false} />
        </SchoolBanner>
        {expired && <Banner tone="warning">{t('sessionExpired')}</Banner>}
        <View style={s.field}>
          <AppText>{t('emailLabel')}</AppText>
          <TextInput style={s.input} accessibilityLabel={t('emailLabel')} value={email} onChangeText={setEmail}
            autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" />
        </View>
        <View style={s.field}>
          <AppText>{t('passwordLabel')}</AppText>
          <TextInput style={s.input} accessibilityLabel={t('passwordLabel')} value={password} onChangeText={setPassword}
            secureTextEntry autoComplete="current-password" returnKeyType="go" onSubmitEditing={() => void onPress()} />
        </View>
        {failed && <Banner tone="danger">{t('failed')}</Banner>}
        <Button
          testID="sign-in"
          label={t('signIn')}
          onPress={() => void onPress()}
          busy={busy}
          disabled={!ready || !email.trim() || !password}
        />
        <Button kind="secondary" label={t('activate')} onPress={() => router.push('/(auth)/activate')} />
        <View style={s.language}>
          <AppText variant="caption" color="textMuted">
            {t('common:language')}
          </AppText>
          <LanguageSwitcher />
        </View>
      </View>
    </Screen>
  )
}

const useStyles = makeStyles(t => ({
  field: { gap: t.spacing.xs },
  input: { minHeight: 48, paddingHorizontal: t.spacing.md, borderRadius: t.radius.md, borderWidth: 1,
    borderColor: t.colors.border, backgroundColor: t.colors.surface, color: t.colors.text, fontSize: 16 },
  panel: { width: '100%', maxWidth: 480, alignSelf: 'center', marginTop: t.spacing.xxl, gap: t.spacing.lg },
  logo: { width: 60, height: 60, borderRadius: 20, marginBottom: t.spacing.md },
  language: { gap: t.spacing.sm, paddingTop: t.spacing.xl },
}))
