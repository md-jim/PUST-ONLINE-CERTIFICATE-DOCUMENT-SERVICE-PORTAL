import { useMemo, useState } from 'react'
import PageHeader from '../../components/ui/PageHeader'
import Button from '../../components/ui/Button'
import ApplicationsTable from '../../components/student/ApplicationsTable'
import { EmptyState, QueryBoundary } from '../../components/ui/States'
import { useAuth } from '../../hooks/useAuth'
import { useLiveQuery } from '../../hooks/useLiveQuery'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { applicationService } from '../../services/applicationService'
import { STATUS_META } from '../../constants/status'
import { PATHS } from '../../constants/routes'
import { useI18n } from '../../i18n/I18nContext'

export default function MyApplicationsPage() {
  const { t } = useI18n()
  useDocumentTitle('My Applications')
  const { user } = useAuth()
  const query = useLiveQuery(() => applicationService.listByStudent(user.id), user.id)
  const [status, setStatus] = useState('all')
  const [q, setQ] = useState('')

  const filter = useMemo(() => (apps) => {
    const term = q.trim().toLowerCase()
    return apps.filter((a) => (status === 'all' || a.status === status) && (!term || `${a.id} ${applicationService.serviceName(a)}`.toLowerCase().includes(term)))
  }, [status, q])

  return (
    <section>
      <PageHeader title={t('My Applications')} actions={<Button to={PATHS.studentApply}>{t('Apply for Document')}</Button>} />
      <QueryBoundary query={query} loadingLabel="Loading applications…">
        {(apps) => {
          if (apps.length === 0) return <EmptyState title={t('No applications yet')} text={t('Applications you submit will be listed here.')} action={<Button to={PATHS.studentApply}>{t('Apply for Document')}</Button>} />
          const shown = filter(apps)
          return (
            <>
              <div className="mb-4 flex flex-wrap gap-3">
                <div className="w-full sm:w-64">
                  <label htmlFor="app-search" className="sr-only">{t('Search applications')}</label>
                  <input id="app-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Search by ID or document')} className="field-input" />
                </div>
                <div>
                  <label htmlFor="app-status" className="sr-only">{t('Filter by status')}</label>
                  <select id="app-status" value={status} onChange={(e) => setStatus(e.target.value)} className="field-input">
                    <option value="all">{t('All statuses')}</option>
                    {Object.entries(STATUS_META).map(([k, m]) => <option key={k} value={k}>{m.label}</option>)}
                  </select>
                </div>
              </div>
              {shown.length ? <ApplicationsTable applications={shown} /> : <EmptyState title={t('No matching applications')} text={t('Try a different search or status.')} />}
            </>
          )
        }}
      </QueryBoundary>
    </section>
  )
}
