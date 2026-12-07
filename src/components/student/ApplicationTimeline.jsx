import StatusBadge from '../ui/StatusBadge'
import { formatDate } from '../../utils/format'
import { useI18n } from '../../i18n/I18nContext'

/** stages: [{ status, at, note? }] — notes are only passed in for the owning student. */
export default function ApplicationTimeline({ stages }) {
  const { t } = useI18n()
  return (
    <ol className="space-y-3">
      {stages.map((s, i) => (
        <li key={`${s.status}-${i}`} className="border-l-2 border-brand-200 pl-4">
          <div className="flex flex-wrap items-center gap-2"><StatusBadge status={s.status} /><span className="text-xs text-muted">{formatDate(s.at)}</span></div>
          {s.note && <p className="mt-1 text-sm text-muted">{t(s.note)}</p>}
        </li>
      ))}
    </ol>
  )
}
