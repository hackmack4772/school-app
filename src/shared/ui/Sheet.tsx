// Bottom sheet (modal) and a ConfirmSheet built on it.
import type { ReactNode } from 'react'
import { Modal, Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { makeStyles, useTheme } from '@/shared/theme'
import { Button } from './Button'
import { AppText } from './Text'

type SheetProps = { visible: boolean; onClose: () => void; title?: string; children: ReactNode }

export function Sheet({ visible, onClose, title, children }: SheetProps) {
  const s = useStyles()
  const theme = useTheme()
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={s.backdrop}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t('common:close')}
      />
      <View style={[s.sheet, { paddingBottom: theme.spacing.xl + insets.bottom }]} accessibilityViewIsModal>
        {title ? (
          <AppText variant="title" accessibilityRole="header">
            {title}
          </AppText>
        ) : null}
        {children}
      </View>
    </Modal>
  )
}

export type ConfirmAction = { label: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'danger' }
type ConfirmProps = { visible: boolean; title: string; message: string; actions: ConfirmAction[]; onCancel: () => void }

// Actions are listed top to bottom; Cancel is always last
export function ConfirmSheet({ visible, title, message, actions, onCancel }: ConfirmProps) {
  const { t } = useTranslation()
  return (
    <Sheet visible={visible} onClose={onCancel} title={title}>
      <AppText color="textMuted">{message}</AppText>
      {actions.map(a => (
        <Button key={a.label} label={a.label} kind={a.kind ?? 'primary'} onPress={a.onPress} />
      ))}
      <Button kind="secondary" label={t('common:cancel')} onPress={onCancel} />
    </Sheet>
  )
}

const useStyles = makeStyles(t => ({
  backdrop: { flex: 1, backgroundColor: t.colors.overlay },
  sheet: {
    gap: t.spacing.md,
    padding: t.spacing.xl,
    backgroundColor: t.colors.surface,
    borderTopLeftRadius: t.radius.lg,
    borderTopRightRadius: t.radius.lg,
    width: '100%',
    maxWidth: t.layout.maxContentWidth,
    alignSelf: 'center',
  },
}))
