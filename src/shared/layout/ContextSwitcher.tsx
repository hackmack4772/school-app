// Parents switch child (with the school when their children are in several); teachers switch school.
import { useState } from 'react'
import { Pressable } from 'react-native'
import { Feather } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { childLabel, useCurrentContext, type AppContext } from '@/shared/permissions'
import { makeStyles, useTheme } from '@/shared/theme'
import { AppText, ListItem, Sheet } from '@/shared/ui'

// Organisation-wide access has no school name, so the organisation stands in
const schoolName = (c: AppContext) => c.schoolName ?? c.organisationName

export function ContextSwitcher() {
  const { t } = useTranslation()
  const s = useStyles()
  const theme = useTheme()
  const [open, setOpen] = useState(false)
  const { role, contexts, current, select, children, child, selectChild } = useCurrentContext()

  const parent = role === 'parent' && children.length > 1
  const manySchools = new Set(children.map(c => c.schoolId)).size > 1
  const teacher = role !== 'parent' && contexts.length > 1
  if (!current || (!parent && !teacher)) return null

  const label = parent
    ? t('layout:currentChild', { name: child ? childLabel(child) : '' })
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
                testID={`child-${c.studentId}`}
                title={childLabel(c)}
                subtitle={manySchools ? c.schoolName : undefined}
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
                subtitle={c.schoolName ? c.organisationName : undefined}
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
