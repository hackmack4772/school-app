// Report card hooks: a child's published cards (latest first) and one card's snapshot.
import { useQuery } from '@tanstack/react-query'
import { fetchChildReportCard, fetchChildReportCards } from './api'

export function useChildReportCards(studentId: string) {
  return useQuery({
    queryKey: ['me', 'report-cards', studentId],
    queryFn: async () =>
      (await fetchChildReportCards(studentId)).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)),
    enabled: !!studentId,
  })
}

export function useChildReportCard(studentId: string, cardId: string | null) {
  return useQuery({
    queryKey: ['me', 'report-card', studentId, cardId],
    queryFn: () => fetchChildReportCard(studentId, cardId!),
    enabled: !!studentId && !!cardId,
  })
}
