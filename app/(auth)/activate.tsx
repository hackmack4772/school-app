import { useState } from 'react'
import { Linking, TextInput, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { env } from '@/config/env'
import { makeStyles } from '@/shared/theme'
import { AppText, Banner, Button, Screen } from '@/shared/ui'

export default function ActivateAccount() {
  const { t } = useTranslation('auth')
  const styles = useStyles()
  const [link, setLink] = useState('')
  const [invalid, setInvalid] = useState(false)
  const [busy, setBusy] = useState(false)

  async function activate() {
    setInvalid(false)
    setBusy(true)
    try {
      const url = new URL(link.trim())
      const expected = new URL(env.oidcIssuer + '/login-actions/action-token')
      if (url.origin !== expected.origin || url.pathname !== expected.pathname ||
          url.username || url.password || !url.searchParams.get('key')) {
        setInvalid(true)
        return
      }
      await Linking.openURL(url.href)
      setLink('')
    } catch {
      setInvalid(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      <View style={styles.panel}>
        <AppText variant="title">{t('inviteLink')}</AppText>
        <AppText color="textMuted">{t('inviteHint')}</AppText>
        <TextInput style={styles.input} value={link} accessibilityLabel={t('inviteLink')}
          onChangeText={value => { setLink(value); setInvalid(false) }}
          keyboardType="url" autoCorrect={false} autoCapitalize="none" />
        {invalid && <Banner tone="danger">{t('invalidInvite')}</Banner>}
        <Button label={t('inviteContinue')} disabled={!link.trim()} busy={busy} onPress={() => void activate()} />
      </View>
    </Screen>
  )
}

const useStyles = makeStyles(t => ({
  panel: { width: '100%', maxWidth: 480, alignSelf: 'center', paddingVertical: t.spacing.xl, gap: t.spacing.lg },
  input: { minHeight: 48, borderWidth: 1, borderRadius: t.radius.md, paddingHorizontal: t.spacing.md,
    color: t.colors.text, backgroundColor: t.colors.surface, borderColor: t.colors.border, fontSize: 16 },
}))
