import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import PageHeader from '../../components/ui/PageHeader'
import StatusBadge from '../../components/ui/StatusBadge'
import ApplicationTimeline from '../../components/student/ApplicationTimeline'
import ApplicationSummary from '../../components/application/ApplicationSummary'
import OfficeMessages from '../../components/application/OfficeMessages'
import ReplyForm from '../../components/application/ReplyForm'
import FeeText from '../../components/application/FeeText'
import { EmptyState, LoadingState } from '../../components/ui/States'
import Button from '../../components/ui/Button'
import { useAuth } from '../../hooks/useAuth'
import { useLiveData } from '../../hooks/useLiveData'
import { useSimulatedLoad } from '../../hooks/useSimulatedLoad'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { applicationService, studentHistory } from '../../services/applicationService'
import { processingLabel } from '../../constants/processing'
import { applicationActions } from '../../services/applicationActions'
import { PAYMENT_META } from '../../constants/payment'
import { formatDate, formatDateTime } from '../../utils/format'
import { PATHS } from '../../constants/routes'
import { useI18n } from '../../i18n/I18nContext'

export default function ApplicationDetailPage() {
  const { t } = useI18n()
  const { id } = useParams()
  const { user } = useAuth()
  useDocumentTitle(`Application ${id}`)
  const loading = useSimulatedLoad(id)
  const app = useLiveData(() => applicationService.getOwned(user.id, id)) // live: officer actions appear immediately

  return (
    <section>
      <Link to={PATHS.studentApplications} className="mb-4 inline-flex items-center gap-1 text-sm text-brand-700 hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('My Applications')}</Link>
      {loading || app === undefined ? <LoadingState label={t('Loading application…')} /> : app === null ? (
        <EmptyState title={t('Application not found')} text={t('It may not exist, or it may belong to another account.')} action={<Button to={PATHS.studentApplications} variant="outline">{t('Back to my applications')}</Button>} />
      ) : (
        <>
          <PageHeader title={`${app.id} — ${applicationService.serviceLabel(app)}`} actions={<StatusBadge status={app.status} />} />
          {app.status === 'correction_requested' && (
            <p role="status" className="mb-6 border-l-4 border-amber-400 bg-amber-50 px-4 py-3 text-sm text-warn">{t('The office has requested a correction. Read the message below and send your reply.')}</p>
          )}
          <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr]">
            <dl className="h-fit divide-y divide-line border border-line bg-white text-sm">
              {[
                ['Application ID', app.id],
                ['Submitted', formatDateTime(app.createdAt)],
                ['Last updated', formatDate(app.updatedAt)],
                ['Currently with', app.assignedTo?.name],
                ...(app.processing ? [['Document processing', processingLabel(app.processing.status)]] : []),
                ...(app.collection ? [['Collection', app.collection.status === 'collected' ? `Collected by ${app.collection.collectedBy} on ${formatDate(app.collection.collectedAt)}` : `Ready — ${app.collection.instructions ?? 'arrangements to be confirmed'}`]] : []),
                ['Payment', <span key="p">{t(PAYMENT_META[app.payment?.status]?.label ?? '—')} · <FeeText amount={app.payment?.amount} currency={app.payment?.currency} /></span>],
              ].map(([k, v]) => <div key={k} className="grid grid-cols-[8rem_1fr] gap-2 px-3 py-2"><dt className="text-muted">{t(k)}</dt><dd className="font-medium">{typeof v === 'string' ? t(v) : v}</dd></div>)}
            </dl>
            <div><h2 className="mb-3 text-lg">{t('Progress')}</h2><ApplicationTimeline stages={studentHistory(app)} /></div>
          </div>
          <div className="mt-10">
            <h2 className="mb-3 text-lg">{t('Messages')}</h2>
            <OfficeMessages messages={app.messages} viewer="student" />
            {!['rejected', 'completed'].includes(app.status) && (
              <ReplyForm allowFiles onSend={(text, files) => applicationActions.studentReply(user, app.id, { text, files })}
                label={app.status === 'correction_requested' ? t('Reply to the office') : t('Send a message to the office')}
                hint={t('Your reply is visible to the officers handling this application.')} />
            )}
          </div>
          <div className="mt-10"><h2 className="mb-3 text-lg">{t('Application details')}</h2>
            <ApplicationSummary personal={app.applicant} academic={app.academic} items={app.items} files={app.files} /></div>
        </>
      )}
    </section>
  )
}
