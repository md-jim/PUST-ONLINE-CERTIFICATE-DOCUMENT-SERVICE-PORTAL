import { Link } from 'react-router-dom'
import { AlertTriangle, Bell, CheckCircle2, FileCheck2, Inbox, Info, MessageSquare, PackageCheck, Receipt, XCircle } from 'lucide-react'
import { formatDateTime } from '../../utils/format'
import { cn } from '../../utils/cn'
import { useI18n } from '../../i18n/I18nContext'

const TYPE_META = {
  submitted: { icon: FileCheck2, tone: 'text-brand-700 bg-brand-50' },
  correction_required: { icon: AlertTriangle, tone: 'text-warn bg-amber-50' },
  approved: { icon: CheckCircle2, tone: 'text-ok bg-green-50' },
  payment_update: { icon: Receipt, tone: 'text-brand-700 bg-brand-50' },
  rejected: { icon: XCircle, tone: 'text-danger bg-red-50' },
  status_update: { icon: Info, tone: 'text-brand-700 bg-brand-50' },
  ready_for_collection: { icon: PackageCheck, tone: 'text-ok bg-green-50' },
  // staff
  new_application: { icon: Inbox, tone: 'text-brand-700 bg-brand-50' },
  new_task: { icon: Inbox, tone: 'text-brand-700 bg-brand-50' },
  assigned: { icon: FileCheck2, tone: 'text-ok bg-green-50' },
  student_reply: { icon: MessageSquare, tone: 'text-warn bg-amber-50' },
}

/** Shared notification feed for the Student and Admin portals. `linkFor(n)` builds the "View" link. */
export default function NotificationList({ notifications, linkFor, onMarkRead }) {
  const { t } = useI18n()
  return (
    <ul className="space-y-3">
      {notifications.map((n) => {
        const meta = TYPE_META[n.type] ?? { icon: Bell, tone: 'text-muted bg-surface' }
        const Icon = meta.icon
        return (
          <li key={n.id} className={cn('flex gap-3 border bg-white p-4', n.read ? 'border-line' : 'border-brand-300')}>
            <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full', meta.tone)}><Icon className="h-4 w-4" aria-hidden="true" /></span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base">{t(n.title)}</h2>
                {!n.read && <span className="rounded-sm bg-brand-700 px-1.5 py-0.5 text-xs text-white">{t('New')}</span>}
              </div>
              <p className="mt-0.5 text-sm text-muted">{t(n.message)}</p>
              <p className="mt-1 text-xs text-muted">{formatDateTime(n.createdAt)}</p>
              <div className="mt-2 flex flex-wrap gap-3 text-sm">
                {n.applicationId && <Link to={linkFor(n)} onClick={() => !n.read && onMarkRead(n.id)} className="font-medium text-brand-700 hover:underline">{t('View')} {n.applicationId}</Link>}
                {!n.read && <button type="button" onClick={() => onMarkRead(n.id)} className="text-muted hover:text-brand-700 hover:underline">{t('Mark as read')}</button>}
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
