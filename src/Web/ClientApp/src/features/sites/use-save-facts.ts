import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { SiteDto } from '@/web-api-client'
import { sitesApi } from '@/lib/api'
import { useRefresh } from '@/lib/queries'
import { type SiteFieldValues, updateCommand } from './site-fields'

/** Save some facts of a site; the updated site goes into the cache and every list refreshes. */
export function useSaveFacts(site: SiteDto) {
  const queryClient = useQueryClient()
  const refresh = useRefresh()
  return useMutation({
    mutationFn: (patch: Partial<SiteFieldValues>) => sitesApi.updateSite(site.id, updateCommand(site, patch)),
    onSuccess: (updated) => {
      queryClient.setQueryData(['site', site.id], updated)
      refresh()
    },
  })
}
