// Brand colour of the current organisation (null = default palette).
import { useQuery } from '@tanstack/react-query'
import { useCurrentContext } from '@/shared/permissions'

// TODO(backend): read from the organisation branding setting when the endpoint exists
async function fetchBrandColor(_organisationId: string): Promise<string | null> {
  return null
}

export function useBrandColor(): string | null {
  const organisationId = useCurrentContext().current?.organisationId
  const { data } = useQuery({
    queryKey: ['branding', organisationId],
    queryFn: () => fetchBrandColor(organisationId!),
    enabled: !!organisationId,
    staleTime: Infinity,
  })
  return data ?? null
}
