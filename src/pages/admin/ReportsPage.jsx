import PageHeader from '../../components/ui/PageHeader'
import { BarList, ColumnChart } from '../../components/admin/Charts'
import { LoadingState } from '../../components/ui/States'
import { useAuth } from '../../hooks/useAuth'
import { useLiveData } from '../../hooks/useLiveData'
import { useSimulatedLoad } from '../../hooks/useSimulatedLoad'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { applicationService } from '../../services/applicationService'
import { byDepartment, byDocumentType, byMonth, completedVsPending, statusDistribution } from '../../services/reportService'
import { useI18n } from '../../i18n/I18nContext'

const Panel = ({ id, title, children }) => <section aria-labelledby={id} className="border border-line bg-white p-4"><h2 id={id} className="mb-4 text-base">{title}</h2>{children}</section>

export default function ReportsPage() {
  const { t } = useI18n()
  useDocumentTitle('Reports & Analytics')
  const { user } = useAuth()
  const loading = useSimulatedLoad()
  const apps = useLiveData(() => applicationService.listScoped(user))
  if (loading) return <LoadingState label={t('Preparing reports…')} />
  return (
    <section>
      <PageHeader title={t('Reports & Analytics')} description={t('Computed live from {0} application{1} in your scope.', [apps.length, apps.length === 1 ? '' : 's'])} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel id="r-month" title={t('Applications by month (last 6 months)')}><ColumnChart rows={byMonth(apps)} label={t('Applications by month')} /></Panel>
        <Panel id="r-comp" title={t('Completed and pending applications')}><BarList rows={completedVsPending(apps)} /></Panel>
        <Panel id="r-dept" title={t('Applications by department')}><BarList rows={byDepartment(apps)} /></Panel>
        <Panel id="r-status" title={t('Status distribution')}><BarList rows={statusDistribution(apps)} /></Panel>
        <div className="lg:col-span-2"><Panel id="r-doc" title={t('Applications by document type')}><BarList rows={byDocumentType(apps)} /></Panel></div>
      </div>
    </section>
  )
}
