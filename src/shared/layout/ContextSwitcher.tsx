// Parents switch child; teachers switch school only when they have more than one.
import { useState } from 'react'
import { Pressable } from 'react-native'
import { Feather } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { useCurrentContext } from '@/shared/permissions'
import { makeStyles, useTheme } from '@/shared/theme'
import { AppText, ListItem, Sheet } from '@/shared/ui'

// TODO(backend): /me has no school names yet, so schools show organisation + short id
const schoolName = (c: { organisationName: string; schoolId: string | null }) =>
  `${c.organisationName} · ${c.schoolId?.slice(0, 8) ?? '*'}`

export function ContextSwitcher() {
  const { t } = useTranslation()
  const s = useStyles()
  const theme = useTheme()
  const [open, setOpen] = useState(false)
  const { role, contexts, current, select, children, child, selectChild } = useCurrentContext()

  const parent = role === 'parent' && children.length > 1
  const teacher = role !== 'parent' && contexts.length > 1
  if (!current || (!parent && !teacher)) return null

  const label = parent
    ? t('layout:currentChild', { name: child?.name ?? '' })
    : t('layout:currentSchool', { name: schoolName(current) })
  const title = parent ? t('layout:switchChild') : t('layout:switchSchool')

  return (
    <>
      <Pressable
        testID="context-switcher"
        accessibilityRole="button"
        accessibilityLabel={`${label}. ${title}`}
        onPress={() => setOpen(true)}
        style={s.pill}
      >
        <AppText variant="caption" style={s.text} numberOfLines={1}>
          {label}
        </AppText>
        <Feather name="chevron-down" size={theme.layout.iconSize} color={theme.colors.primary} />
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} title={title}>
        {parent
          ? children.map(c => (
              <ListItem
                key={c.studentId}
                title={c.name}
                subtitle={c.className}
                selected={c.studentId === child?.studentId}
                onPress={() => {
                  selectChild(c.studentId)
                  setOpen(false)
                }}
              />
            ))
          : contexts.map((c, i) => (
              <ListItem
                key={`${c.organisationId}:${c.schoolId}`}
                title={schoolName(c)}
                selected={c === current}
                onPress={() => {
                  select(i)
                  setOpen(false)
                }}
              />
            ))}
      </Sheet>
    </>
  )
}

const useStyles = makeStyles(t => ({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: t.spacing.xs,
    minHeight: t.touch.min,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceMuted,
  },
  text: { color: t.colors.primary, flexShrink: 1 },
}))
