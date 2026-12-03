// Push registration once per sign-in, the notifications list with its unread count and mark read, and one announcement.
import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchAnnouncement, fetchNotifications, markNotificationRead, type AppNotification } from './api'
import { registerForPush } from './register'

export function usePushRegistration(enabled: boolean) {
  useEffect(() => {
    if (enabled) void registerForPush()
  }, [enabled])
}

const KEY = ['me', 'notifications']

// One list feeds both the screen and the tab badge; checked again every minute while the app is open
export function useNotifications(enabled = true) {
  return useQuery({ queryKey: KEY, queryFn: fetchNotifications, enabled, refetchInterval: 60_000 })
}

export function useUnreadCount(enabled: boolean): number {
  return useNotifications(enabled).data?.filter(n => !n.readAt).length ?? 0
}

// Marks read at once on screen; a failed call puts the list back
export function useMarkRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: markNotificationRead,
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: KEY })
      const before = queryClient.getQueryData<AppNotification[]>(KEY)
      const now = new Date().toISOString()
      queryClient.setQueryData<AppNotification[]>(KEY, list =>
        list?.map(n => (n.id === id ? { ...n, readAt: n.readAt ?? now } : n)),
      )
      return { before }
    },
    onError: (_e, _id, ctx) => queryClient.setQueryData(KEY, ctx?.before),
  })
}

export function useAnnouncement(id: string) {
  return useQuery({ queryKey: ['me', 'announcement', id], queryFn: () => fetchAnnouncement(id), enabled: !!id })
}
