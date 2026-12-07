import { useState } from 'react'
import PageHeader from '../../components/ui/PageHeader'
import NotificationList from '../../components/ui/NotificationList'
import Button from '../../components/ui/Button'
import { EmptyState, LoadingState } from '../../components/ui/States'
import { useAuth } from '../../hooks/useAuth'
import { useStaffNotifications } from '../../hooks/useStaffNotifications'
import { useSimulatedLoad } from '../../hooks/useSimulatedLoad'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { adminApplicationPath } from '../../constants/routes'
import { cn } from '../../utils/cn'
import { useI18n } from '../../i18n/I18nContext'

export default function AdminNotificationsPage() {
  const { t } = useI18n()
  useDocumentTitle('Notifications')
  const { user } = useAuth()
  const loading = useSimulatedLoad()
  const { notifications, unreadCount, markRead, markAllRead } = useStaffNotifications(user)
  const [onlyUnread, setOnlyUnread] = useState(false)
  if (loading) return <LoadingState label={t('Loading notifications…')} />

  const shown = onlyUnread ? notifications.filter((n) => !n.read) : notifications
  return (
    <section>
      <PageHeader title={t('Notifications')} description={unreadCount ? t('{0} unread', [unreadCount]) : t('You are all caught up.')}
        actions={unreadCount > 0 && <Button variant="outline" size="sm" onClick={markAllRead}>{t('Mark all as read')}</Button>} />
      {notifications.length === 0 ? (
        <EmptyState title={t('No notifications yet')} text={t('You are notified when a new application reaches your unit, an application is assigned to you, or a student replies.')} />
      ) : (
        <>
          <div className="mb-4 flex gap-2" role="group" aria-label={t('Filter notifications')}>
            {[['All', false], ['Unread', true]].map(([label, v]) => (
              <button key={label} type="button" aria-pressed={onlyUnread === v} onClick={() => setOnlyUnread(v)}
                className={cn('rounded-md border px-3 py-1.5 text-sm', onlyUnread === v ? 'border-brand-700 bg-brand-700 text-white' : 'border-line bg-white hover:bg-brand-50')}>{label}</button>
            ))}
          </div>
          {shown.length === 0 ? <EmptyState title={t('No unread notifications')} /> : <NotificationList notifications={shown} linkFor={(n) => adminApplicationPath(n.applicationId)} onMarkRead={markRead} />}
        </>
      )}
    </section>
  )
}
