import Button from './Button'
import { useI18n } from '../../i18n/I18nContext'

export default function Pagination({ page, pages, onChange, total }) {
  const { t, n } = useI18n()
  if (pages <= 1) return <p className="mt-3 text-xs text-muted">{total === 1 ? t('1 result') : t('{0} results', [n(total)])}</p>
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
      <span className="text-muted">{t('{0} results · page {1} of {2}', [n(total), n(page), n(pages)])}</span>
      <span className="flex gap-2">
        <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => onChange(page - 1)}>{t('Previous page')}</Button>
        <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => onChange(page + 1)}>{t('Next page')}</Button>
      </span>
    </div>
  )
}
