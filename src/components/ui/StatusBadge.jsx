import { STATUS_META } from '../../constants/status'
import { cn } from '../../utils/cn'
import { useI18n } from '../../i18n/I18nContext'

const tones = {
  neutral: 'bg-surface text-muted border-line',
  info: 'bg-brand-50 text-brand-700 border-brand-200',
  ok: 'bg-green-50 text-ok border-green-200',
  warn: 'bg-amber-50 text-warn border-amber-200',
  danger: 'bg-red-50 text-danger border-red-200',
}

export default function StatusBadge({ status }) {
  const { t } = useI18n()
  const meta = STATUS_META[status] ?? { label: status, tone: 'neutral' }
  return <span className={cn('inline-block rounded-sm border px-2 py-0.5 text-xs font-medium', tones[meta.tone])}>{t(meta.label)}</span>
}
