import { useState } from 'react'
import { CalendarDays, Paperclip } from 'lucide-react'
import { formatDate } from '../../utils/format'
import { useI18n } from '../../i18n/I18nContext'

export default function NoticeCard({ notice, compact = false }) {
  const { t } = useI18n()
  const [showInfo, setShowInfo] = useState(false)
  const { title, date, category, summary, attachment } = notice
  return (
    <article className="border border-line bg-white p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
        <span className="rounded-sm bg-brand-50 px-2 py-0.5 font-medium text-brand-700">{t(category)}</span>
        <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" aria-hidden="true" /><time dateTime={date}>{formatDate(date)}</time></span>
      </div>
      <h3 className="mt-2 text-base">{t(title)}</h3>
      {!compact && <p className="mt-1 text-sm text-muted">{t(summary)}</p>}
      {attachment && (
        <div className="mt-3">
          <button type="button" onClick={() => setShowInfo((v) => !v)} aria-expanded={showInfo}
            className="inline-flex items-center gap-2 rounded-md border border-line px-3 py-1.5 text-sm text-brand-700 hover:bg-brand-50">
            <Paperclip className="h-4 w-4" aria-hidden="true" />{attachment.name}
          </button>
          {showInfo && <p className="mt-2 text-xs text-muted">{t('Attachments are placeholders in this demonstration. Real files will be downloadable once notices are published.')}</p>}
        </div>
      )}
    </article>
  )
}
