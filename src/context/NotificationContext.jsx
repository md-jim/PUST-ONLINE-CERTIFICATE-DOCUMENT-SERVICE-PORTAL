import { createContext, useCallback, useContext } from 'react'
import { invalidateCache } from '../api/store'
import { notificationService } from '../services/notificationService'
import { useLiveData } from '../hooks/useLiveData'
import { useSimulatedLoad } from '../hooks/useSimulatedLoad'
import { useAuth } from '../hooks/useAuth'
import { tr } from '../i18n/translate'

const NotificationContext = createContext(null)
const noop = () => {}

/**
 * Student-area notifications, LIVE against the shared store: when an officer acts (this tab or another),
 * the sidebar badge and the Notifications page update immediately — no reload needed.
 */
export function NotificationProvider({ children }) {
  const { user } = useAuth()
  const loading = useSimulatedLoad(user.id)
  const notifications = useLiveData(() => notificationService.listByStudent(user.id))

  const markRead = useCallback((id) => { notificationService.markRead(user.id, id) }, [user.id])
  const markAllRead = useCallback(() => { notificationService.markAllRead(user.id) }, [user.id])

  const refetch = useCallback(() => { invalidateCache('notifications:') }, [])

  const value = {
    notifications,
    unreadCount: notifications.filter((n) => !n.read).length,
    status: loading ? 'loading' : 'success',
    error: null,
    refetch,
    markRead, markAllRead,
  }
  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>
}

export function useNotifications() {
  const ctx = useContext(NotificationContext)
  if (!ctx) throw new Error(tr('useNotifications must be used inside <NotificationProvider>'))
  return ctx
}
