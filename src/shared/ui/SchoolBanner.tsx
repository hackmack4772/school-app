import type { ReactNode } from 'react'
import { I18nManager, View } from 'react-native'
import { Image } from 'expo-image'
import { makeStyles } from '@/shared/theme'
import { AppText } from './Text'

export function SchoolBanner({ title, detail, children }: { title: string; detail?: string; children?: ReactNode }) {
  const s = useStyles()
  return (
    <View style={s.banner}>
      <Image
        source={require('../../../assets/chinar-valley.png')}
        accessible={false}
        contentFit="cover"
        style={s.art}
      />
      <View style={s.copy}>
        {children}
        <AppText variant="display" accessibilityRole="header" color="bannerText">
          {title}
        </AppText>
        {detail ? <AppText color="bannerMuted">{detail}</AppText> : null}
      </View>
    </View>
  )
}

const useStyles = makeStyles(t => ({
  banner: {
    overflow: 'hidden',
    borderRadius: 28,
    backgroundColor: t.colors.banner,
    padding: t.spacing.xl,
    paddingVertical: t.spacing.xxl,
    minHeight: 180,
    justifyContent: 'center',
  },
  art: {
    position: 'absolute',
    end: 0,
    top: 0,
    bottom: 0,
    width: '100%',
    maxWidth: 550,
    transform: [{ scaleX: I18nManager.isRTL ? -1 : 1 }],
  },
  copy: { width: '71%', gap: t.spacing.sm, alignItems: 'flex-start' },
}))
