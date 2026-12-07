import { AlertTriangle, Inbox, Loader2 } from 'lucide-react'
import Button from './Button'
import { useI18n } from '../../i18n/I18nContext'

export function LoadingState({ label = 'Loading…' }) {
  const { t } = useI18n()
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-12 text-sm text-muted">
      <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />{t(label)}
    </div>
  )
}

export function EmptyState({ title, text, action }) {
  const { t } = useI18n()
  return (
    <div className="border border-dashed border-line bg-white px-6 py-10 text-center">
      <Inbox className="mx-auto h-8 w-8 text-brand-300" aria-hidden="true" />
      <h2 className="mt-2 text-base">{t(title)}</h2>
      {text && <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{t(text)}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ErrorState({ message = 'Something went wrong.', onRetry }) {
  const { t } = useI18n()
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 border border-red-200 bg-red-50 p-4 text-sm text-danger">
      <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
      <p className="flex-1">{t(message)}</p>
      {onRetry && <Button variant="outline" size="sm" onClick={onRetry}>{t('Try again')}</Button>}
    </div>
  )
}

/** Renders loading / error / content for a useAsyncData() result. */
export function QueryBoundary({ query, loadingLabel, children }) {
  if (query.status === 'loading') return <LoadingState label={loadingLabel} />
  if (query.status === 'error') return <ErrorState message={query.error?.message} onRetry={query.refetch} />
  return children(query.data)
}
