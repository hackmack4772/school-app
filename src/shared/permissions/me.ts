// GET /api/v1/me: the signed-in person's organisations, schools, permission keys and language.
import { randomUUID } from 'expo-crypto'
import { z } from 'zod'
import { apiRequest } from '@/shared/api'

export const MeSchema = z.object({
  personId: z.string(),
  // Optional so a /me cached before the language fields still parses
  preferredLocale: z.string().nullable().optional(),
  effectiveLocale: z.string().optional(),
  platformPermissions: z.array(z.string()),
  organisations: z.array(
    z.object({
      organisationId: z.string(),
      name: z.string(),
      // '*' = organisation-wide, its name is null
      schools: z.array(
        z.object({ schoolId: z.string(), name: z.string().nullable(), permissions: z.array(z.string()) }),
      ),
    }),
  ),
})
export type Me = z.infer<typeof MeSchema>

// PUT /api/v1/me/preferences: saves the language to the account (null = school default)
export function savePreferredLocale(preferredLocale: string | null) {
  return apiRequest('/me/preferences', {
    method: 'PUT',
    body: { preferredLocale },
    headers: { 'Idempotency-Key': randomUUID() },
  })
}

// One selectable context = one school in one organisation, with organisation-wide permissions merged in
export type AppContext = {
  organisationId: string
  organisationName: string
  schoolId: string | null // null when the person only has organisation-wide access
  schoolName: string | null
  permissions: string[]
}

export function contextsOf(me: Me): AppContext[] {
  return me.organisations.flatMap((o): AppContext[] => {
    const orgWide = o.schools.find(s => s.schoolId === '*')?.permissions ?? []
    const schools = o.schools.filter(s => s.schoolId !== '*')
    const base = { organisationId: o.organisationId, organisationName: o.name }
    if (schools.length === 0)
      return orgWide.length ? [{ ...base, schoolId: null, schoolName: null, permissions: orgWide }] : []
    return schools.map(s => ({
      ...base,
      schoolId: s.schoolId,
      schoolName: s.name,
      permissions: [...new Set([...orgWide, ...s.permissions])],
    }))
  })
}
