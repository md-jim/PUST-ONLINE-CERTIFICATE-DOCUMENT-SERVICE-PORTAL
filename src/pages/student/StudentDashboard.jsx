import { Link } from 'react-router-dom'
import PageHeader from '../../components/ui/PageHeader'
import Button from '../../components/ui/Button'
import StatCard from '../../components/student/StatCard'
import ApplicationsTable from '../../components/student/ApplicationsTable'
import { EmptyState, QueryBoundary } from '../../components/ui/States'
import { useAuth } from '../../hooks/useAuth'
import { useLiveQuery } from '../../hooks/useLiveQuery'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { applicationService } from '../../services/applicationService'
import { draftService } from '../../services/draftService'
import { formatTime } from '../../utils/format'
import { summarizeApplications } from '../../utils/applicationStats'
import { PATHS } from '../../constants/routes'
import { useI18n } from '../../i18n/I18nContext'

export default function StudentDashboard() {
  const { t } = useI18n()
  useDocumentTitle('Student Dashboard')
  const { user } = useAuth()
  const query = useLiveQuery(() => applicationService.listByStudent(user.id), user.id) // live: officer actions show up immediately
  const draft = draftService.get(user.id)

  return (
    <section>
      <PageHeader title={t('Welcome, {0}', [user.name])} description={t('A summary of your document applications.')}
        actions={<Button to={PATHS.studentApply}>{t('Apply for Document')}</Button>} />
      {draft && (
        <div role="status" className="mb-6 flex flex-wrap items-center justify-between gap-2 border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900">
          <span>{t('You have an unfinished application draft (saved {0}).', [formatTime(draft.updatedAt)])}</span>
          <Button to={PATHS.studentApply} size="sm">{t('Continue draft')}</Button>
        </div>
      )}
      <QueryBoundary query={query} loadingLabel="Loading your applications…">
        {(apps) => {
          const s = summarizeApplications(apps)
          return (
            <div className="space-y-8">
              <dl className="grid grid-cols-2 gap-4 lg:grid-cols-5" aria-label={t('Application summary')}>
                <StatCard label={t('Total Applications')} value={s.total} />
                <StatCard label={t('Submitted')} value={s.submitted} hint={t('Awaiting review')} />
                <StatCard label={t('Pending')} value={s.pending} hint={t('Needs your action')} />
                <StatCard label={t('Processing')} value={s.processing} hint={t('Under review')} />
                <StatCard label={t('Completed')} value={s.completed} hint={t('Approved or ready')} />
              </dl>
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-lg">{t('Recent applications')}</h2>
                  {apps.length > 0 && <Link to={PATHS.studentApplications} className="text-sm font-medium text-brand-700 hover:underline">{t('View all')}</Link>}
                </div>
                {apps.length === 0
                  ? <EmptyState title={t('No applications yet')} text={t('When you apply for a document, it will appear here.')} action={<Button to={PATHS.studentApply}>{t('Apply for Document')}</Button>} />
                  : <ApplicationsTable applications={apps.slice(0, 5)} />}
              </div>
            </div>
          )
        }}
      </QueryBoundary>
    </section>
  )
}
