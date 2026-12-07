import Badge from '../ui/Badge'
import StatusBadge from '../ui/StatusBadge'
import { STATUS_META } from '../../constants/status'
import { formatDateTime } from '../../utils/format'
import { useI18n } from '../../i18n/I18nContext'

const TYPE_LABEL = { remark: 'Remark', assignment: 'Assignment', forward: 'Forwarded', verification: 'Verification', payment: 'Payment', progress: 'Progress update', status: null }

/** Full workflow history incl. internal remarks. (Students only ever see visibleHistory().) */
export default function AdminHistory({ entries }) {
  const { t } = useI18n()
  const list = [...entries].sort((a, b) => b.at.localeCompare(a.at))
  return (
    <ol className="space-y-3">
      {list.map((h) => (
        <li key={h.id} className="border-l-2 border-brand-200 pl-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            {TYPE_LABEL[h.type ?? 'status'] ? <Badge tone="neutral">{t(TYPE_LABEL[h.type])}</Badge> : <StatusBadge status={h.status} />}
            {h.prevStatus && h.prevStatus !== h.status && <span className="text-xs text-muted">{t('from')} {t(STATUS_META[h.prevStatus]?.label ?? h.prevStatus)}</span>}
            <span className="text-xs text-muted">{formatDateTime(h.at)}</span>
          </div>
          <p className="text-xs text-muted">{t(h.actor?.name ?? 'System')}{h.by ? ` (${t(h.by)})` : ''}</p>
          {h.note && <p className="mt-0.5">{t(h.note)}</p>}
          {h.remark && <p className="mt-0.5 italic text-muted">{t('Internal:')} {t(h.remark)}</p>}
        </li>
      ))}
    </ol>
  )
}
