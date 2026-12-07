import { useI18n } from '../../i18n/I18nContext'

export function BarList({ rows, empty = 'No data yet.' }) {
  const { t, n } = useI18n()
  if (!rows.length) return <p className="text-sm text-muted">{t(empty)}</p>
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex justify-between gap-2 text-sm"><span>{t(r.label)}</span><b>{n(r.value)}</b></div>
          <div className="h-2 bg-brand-100" aria-hidden="true"><div className="h-2 bg-brand-700" style={{ width: `${(r.value / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  )
}

export function ColumnChart({ rows, label = 'Chart' }) {
  const { t, n } = useI18n()
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <ul className="flex h-44 items-end gap-3" aria-label={t(label)}>
      {rows.map((r) => (
        <li key={r.key ?? r.label} className="flex h-full flex-1 flex-col items-center justify-end text-xs">
          <b className="mb-1">{n(r.value)}</b>
          <div className="w-full max-w-12 bg-brand-700" style={{ height: `${(r.value / max) * 100}%`, minHeight: r.value ? 4 : 0 }} aria-hidden="true" />
          <span className="mt-1 text-muted">{t(r.label)}</span>
        </li>
      ))}
    </ul>
  )
}
