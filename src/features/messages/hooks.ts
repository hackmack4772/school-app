// Teacher announcement hooks: the sent list, the ones still on the phone, the audiences and the new-announcement form.
import { useCallback, useEffect, useRef, useState } from 'react'
import { randomUUID } from 'expo-crypto'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import i18n from '@/shared/i18n'
import { useOutbox } from '@/shared/offline'
import { hapticSuccess, toast } from '@/shared/ui'
import { fetchAudiences, fetchMyAnnouncements, queueAnnouncement, type Audience } from './api'

export function useMyAnnouncements(schoolId: string | null) {
  return useQuery({
    queryKey: ['announcements', schoolId, 'mine'],
    queryFn: () => fetchMyAnnouncements(schoolId!),
    enabled: !!schoolId,
  })
}

export function useAudiences(schoolId: string | null) {
  return useQuery({
    queryKey: ['announcements', schoolId, 'audiences'],
    queryFn: () => fetchAudiences(schoolId!),
    enabled: !!schoolId,
  })
}

// Announcements for this school still waiting in the outbox; once they are sent the list is reloaded
export function usePendingAnnouncements(schoolId: string | null) {
  const pending = useOutbox().pending.filter(i => i.dedupeKey.startsWith(`announcement:${schoolId}:`))
  const queryClient = useQueryClient()
  const count = useRef(pending.length)
  useEffect(() => {
    if (pending.length < count.current)
      void queryClient.invalidateQueries({ queryKey: ['announcements', schoolId, 'mine'] })
    count.current = pending.length
  }, [pending.length, queryClient, schoolId])
  return pending.map(i => ({ id: i.id, label: i.label, ...(i.body as { title: string }) }))
}

export const TITLE_MAX = 120
export const BODY_MAX = 4000
export type AnnouncementErrors = Partial<Record<'audience' | 'title' | 'body', string>>

// Checks the form before it is queued; the server checks the audience against the sender's scope again
export function validateAnnouncement(v: { audience: Audience | null; title: string; body: string }) {
  const e: AnnouncementErrors = {}
  if (!v.audience) e.audience = 'messages:audienceRequired'
  if (!v.title) e.title = 'messages:titleRequired'
  else if (v.title.length > TITLE_MAX) e.title = 'messages:titleTooLong'
  if (!v.body) e.body = 'messages:bodyRequired'
  else if (v.body.length > BODY_MAX) e.body = 'messages:bodyTooLong'
  return e
}

// The draft id makes the Idempotency-Key: a double tap queues one announcement, a new form a new one
export function useNewAnnouncementForm(schoolId: string | null, onQueued: () => void) {
  const [draftId, setDraftId] = useState(() => randomUUID())
  const [audience, setAudience] = useState<Audience | null>(null)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [errors, setErrors] = useState<AnnouncementErrors>({})
  const [saving, setSaving] = useState(false)

  const submit = useCallback(async () => {
    if (!schoolId || saving) return
    const v = { audience, title: title.trim(), body: body.trim() }
    const e = validateAnnouncement(v)
    setErrors(e)
    if (!v.audience || Object.keys(e).length) return
    setSaving(true)
    const label = `${i18n.t('messages:announcement')} · ${v.title}`
    try {
      await queueAnnouncement({ schoolId, draftId, audience: v.audience, title: v.title, body: v.body, label })
      setDraftId(randomUUID())
      setAudience(null)
      setTitle('')
      setBody('')
      hapticSuccess()
      toast.show(i18n.t('messages:queued'), 'success')
      onQueued()
    } finally {
      setSaving(false)
    }
  }, [schoolId, saving, audience, title, body, draftId, onQueued])

  return { audience, setAudience, title, setTitle, body, setBody, errors, saving, submit }
}
