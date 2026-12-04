// A child's profile as the parent may read it: details, address, emergency contacts, health, masked identifiers, documents.
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { formatDate } from '@/shared/i18n'
import { OfflineBanner } from '@/shared/offline'
import { makeStyles } from '@/shared/theme'
import { AppText, Banner, Button, Card, ErrorState, LoadingSkeleton, Screen, StatusChip } from '@/shared/ui'
import { IDENTIFIER_KINDS, last4Of, type ChildProfile } from '../api'
import { useChildPhoto, useChildProfile } from '../hooks'

type Section = 'basic' | 'contact' | 'health' | 'identifiers' | 'documents' | 'consent'
// Which section each completeness gap belongs to; a gap the app does not know yet shows under Details
const SECTION_OF: Record<string, Section> = {
  address: 'contact',
  emergencyContact: 'contact',
  primaryGuardian: 'contact',
  bloodGroup: 'health',
  pen: 'identifiers',
  apaar: 'identifiers',
  birthCertificate: 'documents',
  coreConsent: 'consent',
}

export function ChildProfileScreen({ studentId }: { studentId: string }) {
  const { t } = useTranslation('profile')
  const s = useStyles()
  const query = useChildProfile(studentId)
  const p = query.data
  const photo = useChildPhoto(studentId, p?.photoUrl)
  const open = (screen: 'consent' | 'correction') =>
    router.push({ pathname: `/child/[studentId]/${screen}`, params: { studentId } })

  if (query.isPending) return <LoadingSkeleton lines={6} />
  if (!p) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />

  const missing = (section: Section) =>
    p.completeness.missing.filter(k => (SECTION_OF[k] ?? 'basic') === section).map(k => t(`missing.${k}`, k))
  const address = p.contact?.address
  const addressLines = address
    ? [address.line1, address.line2, address.city, address.district, address.state, address.pincode].filter(Boolean)
    : []

  return (
    <Screen refreshing={query.isRefetching} onRefresh={() => void query.refetch()}>
      <OfflineBanner />
      <Card testID="profile-header">
        <View style={s.header}>
          {photo ? <Image source={photo} style={s.photo} accessibilityLabel={t('photo')} /> : null}
          <View style={s.grow}>
            <AppText variant="title" accessibilityRole="header">
              {p.displayName}
            </AppText>
            {p.admissionNumber ? (
              <AppText color="textMuted">{t('admissionNo', { number: p.admissionNumber })}</AppText>
            ) : null}
          </View>
        </View>
        <AppText color="textMuted" testID="profile-completeness">
          {t('completeness', { done: p.completeness.done, total: p.completeness.total })}
        </AppText>
      </Card>
      {p.healthAlert ? (
        <Banner tone="warning" testID="profile-health-alert">
          {t('healthAlert', { note: p.healthAlert })}
        </Banner>
      ) : null}

      <Group title={t('section.basic')} missing={missing('basic')}>
        <Row label={t('field.nameLocal')} value={p.nameLocal} />
        <Row label={t('field.dateOfBirth')} value={p.dateOfBirth ? formatDate(p.dateOfBirth) : null} />
        <Row label={t('field.gender')} value={p.gender ? t(`gender.${p.gender}`, p.gender) : null} />
        <Row label={t('field.motherTongue')} value={p.motherTongue} />
        <Row label={t('field.nationality')} value={p.nationality} />
        <Row label={t('field.fatherName')} value={p.fatherName} />
        <Row label={t('field.motherName')} value={p.motherName} />
        <Row label={t('field.nameAsInAadhaar')} value={p.nameAsInAadhaar} />
      </Group>

      <Group title={t('section.contact')} missing={missing('contact')}>
        <Row label={t('field.address')} value={addressLines.join(', ')} />
        {p.contact?.emergencyContacts.map(c => (
          <Row
            key={c.position}
            label={t('emergencyContact', { position: c.position })}
            value={`${c.name} · ${c.relationship} · ${c.phone}`}
          />
        ))}
      </Group>

      <Group title={t('section.health')} missing={missing('health')}>
        <Row label={t('field.bloodGroup')} value={bloodGroup(p, t('bloodUnknown'))} />
        <Row label={t('allergies')} value={p.health?.allergies.join(', ')} />
        <Row label={t('conditions')} value={p.health?.conditions.join(', ')} />
        <Row label={t('healthNotes')} value={p.health?.notes} />
      </Group>

      <Group title={t('section.identifiers')} missing={missing('identifiers')} hint={t('maskedHint')}>
        {IDENTIFIER_KINDS.map(kind => {
          const value = p.identifiers?.[kind]
          const last4 = last4Of(value)
          const extra = typeof value === 'object' && value ? value : null
          const parts = [
            kind === 'apaar' && extra?.status ? t(`apaarStatus.${extra.status}`, extra.status) : null,
            last4 ? t('masked', { last4 }) : null,
            kind === 'aadhaar' && extra?.sighted ? t('sighted') : null,
          ]
          return (
            <Row
              key={kind}
              testID={`profile-id-${kind}`}
              label={t(`identifier.${kind}`)}
              value={parts.filter(Boolean).join(' · ')}
            />
          )
        })}
      </Group>

      <Group title={t('section.documents')} missing={missing('documents')}>
        {p.documents?.length ? (
          p.documents.map(d => (
            <View key={d.documentId} style={s.document} testID={`profile-document-${d.documentId}`}>
              <AppText style={s.grow}>
                {d.type === 'other' && d.label ? d.label : t(`documentType.${d.type}`, d.type)}
              </AppText>
              <StatusChip
                tone={d.verifiedAt ? 'success' : 'neutral'}
                label={t(d.verifiedAt ? 'verified' : 'notVerified')}
              />
            </View>
          ))
        ) : (
          <AppText color="textMuted">{t('noDocuments')}</AppText>
        )}
      </Group>

      <Group title={t('section.consent')} missing={missing('consent')}>
        <AppText color="textMuted">{t('consentBody')}</AppText>
        <Button testID="profile-consent" label={t('consent.title')} onPress={() => open('consent')} />
      </Group>
      <Button
        kind="secondary"
        testID="profile-correction"
        label={t('correction.title')}
        onPress={() => open('correction')}
      />
    </Screen>
  )
}

const bloodGroup = (p: ChildProfile, unknown: string) =>
  p.health?.bloodGroup === 'unknown' ? unknown : p.health?.bloodGroup

type GroupProps = { title: string; missing: string[]; hint?: string; children: ReactNode }

// One card per section, with what the school still needs for it
function Group({ title, missing, hint, children }: GroupProps) {
  const { t } = useTranslation('profile')
  return (
    <Card>
      <AppText variant="subtitle" accessibilityRole="header">
        {title}
      </AppText>
      {hint ? (
        <AppText variant="caption" color="textMuted">
          {hint}
        </AppText>
      ) : null}
      {children}
      {missing.length ? (
        <AppText variant="caption" color="warning">
          {t('missingList', { items: missing.join(', ') })}
        </AppText>
      ) : null}
    </Card>
  )
}

function Row({ label, value, testID }: { label: string; value?: string | null; testID?: string }) {
  const { t } = useTranslation('profile')
  return (
    <View>
      <AppText variant="caption" color="textMuted">
        {label}
      </AppText>
      <AppText testID={testID}>{value || t('notRecorded')}</AppText>
    </View>
  )
}

const useStyles = makeStyles(t => ({
  header: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  photo: { width: t.touch.min * 1.5, height: t.touch.min * 1.5, borderRadius: t.radius.md },
  grow: { flex: 1 },
  document: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
}))
