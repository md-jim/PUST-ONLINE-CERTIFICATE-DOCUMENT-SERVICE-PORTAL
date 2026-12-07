import { useCallback } from 'react'
import { notificationService } from '../services/notificationService'
import { useLiveData } from './useLiveData'

/** Live notifications for the signed-in officer / admin. */
export function useStaffNotifications(user) {
  const notifications = useLiveData(() => (user ? notificationService.listByStaff(user.id) : []))
  const markRead = useCallback((id) => notificationService.markReadStaff(user.id, id), [user])
  const markAllRead = useCallback(() => notificationService.markAllReadStaff(user.id), [user])
  return { notifications, unreadCount: notifications.filter((n) => !n.read).length, markRead, markAllRead }
}
