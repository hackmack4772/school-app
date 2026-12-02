// GET /me/children: a guardian's children across every organisation (one login, several children).
import { apiRequest } from '@/shared/api'

export type Child = {
  organisationId: string
  schoolId: string
  schoolName: string
  studentId: string
  displayName: string
  sectionName: string
}

export async function fetchMyChildren(): Promise<Child[]> {
  return (await apiRequest<{ items: Child[] }>('/me/children')).items
}

// "Aarav Sharma · 9-B"
export const childLabel = (c: Child) => (c.sectionName ? `${c.displayName} · ${c.sectionName}` : c.displayName)
