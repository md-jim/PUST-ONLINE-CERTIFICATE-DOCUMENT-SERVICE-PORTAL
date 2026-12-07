import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import PageHeader from '../../components/ui/PageHeader'
import Button from '../../components/ui/Button'
import StatusBadge from '../../components/ui/StatusBadge'
import ApplicationTimeline from '../../components/student/ApplicationTimeline'
import { ErrorState, QueryBoundary } from '../../components/ui/States'
import { useAuth } from '../../hooks/useAuth'
import { useLiveQuery } from '../../hooks/useLiveQuery'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { applicationService, studentHistory } from '../../services/applicationService'
import { formatDate } from '../../utils/format'
import { useI18n } from '../../i18n/I18nContext'

export default function TrackApplicationPage() {
  const { t } = useI18n()
  useDocumentTitle('Track Application')
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const id = params.get('id') ?? ''
  const [input, setInput] = useState(id)
  const mine = useLiveQuery(() => applicationService.listByStudent(user.id), user.id)
  const result = useLiveQuery(() => (id ? applicationService.getOwned(user.id, id) : undefined), `${user.id}:${id}`)

  const submit = (e) => { e.preventDefault(); setParams(input.trim() ? { id: input.trim() } : {}) }

  return (
    <section>
      <PageHeader title={t('Track Application')} description={t('Look up the status of any application on your account.')} />
      <form onSubmit={submit} className="mb-4 flex max-w-xl gap-2">
        <div className="flex-1">
          <label htmlFor="track-id" className="sr-only">{t('Application ID')}</label>
          <input id="track-id" value={input} onChange={(e) => setInput(e.target.value)} placeholder={t('Application ID, e.g. APP-0001')} className="field-input" />
        </div>
        <Button type="submit">{t('Track')}</Button>
      </form>

      {mine.status === 'success' && mine.data.length > 0 && (
        <p className="mb-6 flex flex-wrap items-center gap-2 text-sm text-muted">{t('Your applications:')}
          {mine.data.map((a) => (
            <button key={a.id} type="button" onClick={() => { setInput(a.id); setParams({ id: a.id }) }}
              className="rounded-sm border border-line px-2 py-0.5 text-brand-700 hover:bg-brand-50">{a.id}</button>
          ))}
        </p>
      )}

      {id && (
        <QueryBoundary query={result} loadingLabel="Looking up application…">
          {(app) => !app ? (
            <ErrorState message={`No application with ID “${id}” was found on your account.`} />
          ) : (
            <div className="max-w-2xl border border-line bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div><p className="font-semibold text-brand-900">{app.id}</p><p className="text-sm text-muted">{t('{0} · submitted {1}', [applicationService.serviceLabel(app), formatDate(app.createdAt)])}</p></div>
                <StatusBadge status={app.status} />
              </div>
              <h2 className="mb-3 mt-5 text-base">{t('Progress')}</h2>
              <ApplicationTimeline stages={studentHistory(app)} />
            </div>
          )}
        </QueryBoundary>
      )}
    </section>
  )
}
