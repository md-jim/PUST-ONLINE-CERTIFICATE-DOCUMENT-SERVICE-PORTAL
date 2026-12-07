import { MessageSquare, Paperclip } from 'lucide-react'
import { formatDateTime } from '../../utils/format'
import { cn } from '../../utils/cn'
import { useI18n } from '../../i18n/I18nContext'

/** Two-way thread between the university and the student. `viewer`: 'student' | 'admin'. */
export default function OfficeMessages({ messages, viewer = 'student' }) {
  const { t } = useI18n()
  if (!messages?.length) return <p className="flex items-center gap-2 text-sm text-muted"><MessageSquare className="h-4 w-4" aria-hidden="true" />{viewer === 'student' ? t('No messages from the university yet.') : t('No messages yet.')}</p>
  return (
    <ul className="space-y-3">
      {messages.map((m) => {
        const mine = (viewer === 'student') === (m.from === 'student')
        const who = m.from === 'student' ? (viewer === 'student' ? 'You' : `${m.senderName ?? 'Student'} (student)`) : t(m.officeName ?? 'University')
        return (
          <li key={m.id} className={cn('border p-3 text-sm', mine ? 'ml-6 border-brand-200 bg-brand-50' : 'mr-6 border-line bg-white')}>
            <p className="text-xs text-muted">{who} · {formatDateTime(m.at)}</p>
            <p className="mt-1">{t(m.text)}</p>
            {m.attachments?.length > 0 && (
              <ul className="mt-2 space-y-0.5 text-xs text-muted">
                {m.attachments.map((f) => <li key={f.id} className="flex items-center gap-1"><Paperclip className="h-3 w-3" aria-hidden="true" />{f.name}</li>)}
              </ul>
            )}
          </li>
        )
      })}
    </ul>
  )
}
