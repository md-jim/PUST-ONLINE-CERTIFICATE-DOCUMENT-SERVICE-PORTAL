import { useI18n } from '../../i18n/I18nContext'

export default function StatCard({ label, value, hint }) {
  const { t, n } = useI18n()
  return (
    <div className="border border-line bg-white p-4">
      <dt className="text-sm text-muted">{t(label)}</dt>
      <dd className="mt-1 text-3xl font-semibold text-brand-900">{typeof value === 'number' ? n(value) : value}</dd>
      {hint && <p className="mt-1 text-xs text-muted">{t(hint)}</p>}
    </div>
  )
}
