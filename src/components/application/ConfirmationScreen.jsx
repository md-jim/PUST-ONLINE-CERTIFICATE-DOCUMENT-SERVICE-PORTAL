import { CheckCircle2 } from 'lucide-react'
import { useEffect, useRef } from 'react'
import Button from '../ui/Button'
import StatusBadge from '../ui/StatusBadge'
import FeeText from './FeeText'
import { applicationService } from '../../services/applicationService'
import { formatDateTime } from '../../utils/format'
import { PATHS } from '../../constants/routes'
import { useI18n } from '../../i18n/I18nContext'

export default function ConfirmationScreen({ application: app, onNew }) {
  const { t } = useI18n()
  const ref = useRef(null)
  useEffect(() => { ref.current?.focus() }, [])
  const rows = [
    ['Application ID', <b key="i" className="text-brand-900">{app.id}</b>],
    ['Submitted on', formatDateTime(app.createdAt)],
    ['Documents', applicationService.serviceLabel(app)],
    ['Status', <StatusBadge key="s" status={app.status} />],
    ['Currently with', app.assignedTo.name],
    ['Payment', app.payment.amount === null ? <span key="p" className="text-muted">{t('Awaiting fee confirmation — no payment is required in this demo')}</span> : <FeeText key="p" amount={app.payment.amount} currency={app.payment.currency} />],
  ]
  return (
    <div role="status" className="mx-auto max-w-2xl">
      <div className="flex items-center gap-3 border border-green-200 bg-green-50 p-4 text-ok">
        <CheckCircle2 className="h-8 w-8 shrink-0" aria-hidden="true" />
        <div><h2 ref={ref} tabIndex={-1} className="!text-ok text-xl outline-none">{t('Application submitted')}</h2><p className="text-sm">{t('Keep your Application ID to track progress.')}</p></div>
      </div>
      <dl className="mt-4 divide-y divide-line border border-line bg-white text-sm">
        {rows.map(([k, v]) => <div key={k} className="grid grid-cols-[9rem_1fr] gap-2 px-4 py-2.5"><dt className="text-muted">{t(k)}</dt><dd>{typeof v === 'string' ? t(v) : v}</dd></div>)}
      </dl>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button to={`${PATHS.studentTrack}?id=${app.id}`}>{t('Track this application')}</Button>
        <Button to={`${PATHS.studentApplications}/${app.id}`} variant="outline">{t('View details')}</Button>
        <Button to={PATHS.student} variant="ghost">{t('Back to dashboard')}</Button>
        <Button variant="ghost" onClick={onNew}>{t('Start another application')}</Button>
      </div>
    </div>
  )
}
