import { Link } from 'react-router-dom'
import PageHeader from '../../components/ui/PageHeader'
import StatCard from '../../components/student/StatCard'
import AdminApplicationsTable from '../../components/admin/AdminApplicationRow'
import { BarList } from '../../components/admin/Charts'
import { LoadingState } from '../../components/ui/States'
import { useAuth } from '../../hooks/useAuth'
import { useLiveData } from '../../hooks/useLiveData'
import { useSimulatedLoad } from '../../hooks/useSimulatedLoad'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { applicationService } from '../../services/applicationService'
import { adminStats, byDepartment, pendingTasks, recentActivities, statusDistribution } from '../../services/reportService'
import { orgService } from '../../services/orgService'
import { ROLES, ROLE_LABELS } from '../../constants/roles'
import { isOpen, withMyUnit } from '../../services/permissions'
import { PATHS } from '../../constants/routes'
import { formatDateTime } from '../../utils/format'
import { useI18n } from '../../i18n/I18nContext'
import { tr } from '../../i18n/translate'

const Panel = ({ title, children, id }) => <section aria-labelledby={id} className="border border-line bg-white p-4"><h2 id={id} className="mb-3 text-base">{title}</h2>{children}</section>

export default function AdminDashboard() {
  const { t, n } = useI18n()
  useDocumentTitle('Administration Dashboard')
  const { user } = useAuth()
  const loading = useSimulatedLoad()
  const apps = useLiveData(() => applicationService.listScoped(user)) // same central store the students write to
  const activities = useLiveData(() => recentActivities(user))
  if (loading) return <LoadingState label={t('Loading dashboard…')} />

  const s = adminStats(apps)
  const unit = user.role === ROLES.DEPARTMENT_OFFICER ? orgService.getDepartment(user.departmentId)?.name : user.role === ROLES.OFFICE_OFFICER ? orgService.getOffice(user.officeId)?.name : null
  const tasks = pendingTasks(user, apps)
  const cards = [['Total Applications', s.total], ['New Applications', s.new], ['Pending Applications', s.pending], ['Under Review', s.underReview], ['Correction Required', s.correction], ['Approved Applications', s.approved], ['Completed Applications', s.completed]]

  return (
    <section>
      <PageHeader title={t('{0} Dashboard', [t(ROLE_LABELS[user.role])])} description={unit ? t('{0} · showing only the applications in your scope.', [tr(unit)]) : t('Overview of all applications across the university.')} />
      <dl className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-7" aria-label={t('Application statistics')}>
        {cards.map(([l, n]) => <StatCard key={l} label={l} value={n} />)}
      </dl>

      {user.role !== ROLES.SUPER_ADMIN && (
        <dl className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4" aria-label={t('My workload')}>
          <StatCard label={t('With my unit')} value={apps.filter((a) => isOpen(a) && withMyUnit(user, a)).length} hint={t('Open and awaiting your unit')} />
          <StatCard label={t('Assigned to me')} value={apps.filter((a) => isOpen(a) && a.assignedOfficerId === user.id).length} />
          <StatCard label={t('Waiting for student')} value={apps.filter((a) => a.status === 'correction_requested' && withMyUnit(user, a)).length} hint={t('Correction requested')} />
          <StatCard label={t('New student replies')} value={apps.filter((a) => a.flags?.studentReplied).length} />
        </dl>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Panel id="status" title={t('Application status overview')}><BarList rows={statusDistribution(apps)} /></Panel>
        <Panel id="dept" title={t('Department-wise applications')}><BarList rows={byDepartment(apps)} /></Panel>
        <Panel id="tasks" title={t('Pending tasks')}>
          {tasks.length === 0 ? <p className="text-sm text-muted">{t('Nothing needs your attention right now.')}</p> : (
            <ul className="space-y-2 text-sm">{tasks.map((task) => <li key={task.text}><Link to={task.to} className="text-brand-700 hover:underline"><b>{n(task.n)}</b> {t(task.text)}</Link></li>)}</ul>
          )}
        </Panel>
        <Panel id="activity" title={t('Recent activities')}>
          {activities.length === 0 ? <p className="text-sm text-muted">{t('No activity yet.')}</p> : (
            <ul className="divide-y divide-line text-sm">
              {activities.map((l) => (
                <li key={l.id} className="py-2"><b>{t(l.action)}</b>{l.applicationId && <> · <Link className="text-brand-700 hover:underline" to={`${PATHS.adminApplications}/${l.applicationId}`}>{l.applicationId}</Link></>}
                  <span className="block text-xs text-muted">{tr(l.actor?.name)} · {formatDateTime(l.at)}</span></li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-8">
        <div className="mb-3 flex items-center justify-between"><h2 className="text-lg">{t('Recent applications')}</h2><Link to={PATHS.adminApplications} className="text-sm font-medium text-brand-700 hover:underline">{t('View all')}</Link></div>
        <AdminApplicationsTable rows={apps.slice(0, 6)} />
      </div>
    </section>
  )
}
