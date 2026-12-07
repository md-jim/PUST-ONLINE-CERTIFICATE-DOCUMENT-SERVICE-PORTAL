import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../../components/ui/PageHeader'
import Button from '../../components/ui/Button'
import DataTable from '../../components/ui/DataTable'
import ActionDialog from '../../components/ui/ActionDialog'
import FeeText from '../../components/application/FeeText'
import PaymentBadge from '../../components/admin/PaymentBadge'
import StatCard from '../../components/student/StatCard'
import { LoadingState } from '../../components/ui/States'
import { useAuth } from '../../hooks/useAuth'
import { useLiveData } from '../../hooks/useLiveData'
import { useSimulatedLoad } from '../../hooks/useSimulatedLoad'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { applicationService } from '../../services/applicationService'
import { applicationActions } from '../../services/applicationActions'
import { can } from '../../services/permissions'
import { PAYMENT_META } from '../../constants/payment'
import { adminApplicationPath } from '../../constants/routes'
import { useI18n } from '../../i18n/I18nContext'

/** Payment status lives on each application (`payment`). No real payments are processed. */
export default function PaymentsPage() {
  const { t } = useI18n()
  useDocumentTitle('Payment Management')
  const { user } = useAuth()
  const loading = useSimulatedLoad()
  const apps = useLiveData(() => applicationService.listScoped(user))
  const [status, setStatus] = useState(''); const [q, setQ] = useState('')
  const [dialog, setDialog] = useState(null); const [flash, setFlash] = useState('')
  const rows = useMemo(() => apps.filter((a) => (!status || a.payment?.status === status) && (!q.trim() || `${a.id} ${a.applicant.roll} ${a.applicant.fullName} ${a.payment?.transactionId ?? ''}`.toLowerCase().includes(q.trim().toLowerCase()))), [apps, status, q])
  if (loading) return <LoadingState label={t('Loading payments…')} />

  const update = (a) => setDialog({
    title: t('Update payment — {0}', [a.id]), description: t('Placeholder only: no real payment is processed or verified.'),
    fields: [
      { name: 'status', label: t('Payment status'), type: 'select', defaultValue: a.payment.status, options: Object.entries(PAYMENT_META).map(([v, m]) => ({ value: v, label: t(m.label) })) },
      { name: 'method', label: t('Payment method'), type: 'text', defaultValue: a.payment.method ?? '', placeholder: t('e.g. Demo payment') },
      { name: 'transactionId', label: t('Transaction ID'), type: 'text', defaultValue: a.payment.transactionId ?? '' },
    ],
    confirmLabel: t('Save'), success: t('Payment for {0} updated.', [a.id]), onSubmit: (v) => applicationActions.setPayment(user, a.id, v),
  })
  const columns = [
    { key: 'id', header: t('Application ID'), render: (a) => <Link className="font-medium text-brand-700 hover:underline" to={adminApplicationPath(a.id)}>{a.id}</Link> },
    { key: 'stu', header: t('Student'), render: (a) => <>{a.applicant.fullName}<span className="block text-xs text-muted">{a.applicant.roll} · {a.applicant.mobile}</span></> },
    { key: 'amt', header: t('Amount'), render: (a) => <FeeText amount={a.payment?.amount} currency={a.payment?.currency} /> },
    { key: 'm', header: t('Method'), render: (a) => (a.payment?.method ? t(a.payment.method) : '—') },
    { key: 't', header: t('Transaction ID'), render: (a) => a.payment?.transactionId ?? '—' },
    { key: 's', header: t('Status'), render: (a) => <PaymentBadge status={a.payment?.status} /> },
    { key: 'act', header: <span className="sr-only">{t('Actions')}</span>, render: (a) => can(user, a, 'payment') && <Button size="sm" variant="ghost" onClick={() => update(a)} aria-label={t('Update payment for {0}', [a.id])}>{t('Update')}</Button> },
  ]
  return (
    <section>
      <PageHeader title={t('Payment Management')} description={t('Mock payment records. Amounts stay blank until official fees are configured.')} />
      {flash && <p role="status" className="mb-4 border-l-4 border-ok bg-green-50 px-4 py-2 text-sm text-ok">{flash}</p>}
      <dl className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Object.entries(PAYMENT_META).map(([k, m]) => <StatCard key={k} label={m.label} value={apps.filter((a) => a.payment?.status === k).length} />)}
      </dl>
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="w-full sm:w-72"><label htmlFor="p-q" className="sr-only">{t('Search payments')}</label><input id="p-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Search ID, roll, name or transaction')} className="field-input" /></div>
        <div><label htmlFor="p-st" className="sr-only">{t('Payment status')}</label><select id="p-st" value={status} onChange={(e) => setStatus(e.target.value)} className="field-input"><option value="">{t('All statuses')}</option>{Object.entries(PAYMENT_META).map(([k, m]) => <option key={k} value={k}>{t(m.label)}</option>)}</select></div>
      </div>
      <DataTable caption="Payments" columns={columns} rows={rows} empty="No payments match" />
      <ActionDialog config={dialog} onClose={() => setDialog(null)} onDone={(m) => m && setFlash(m)} />
    </section>
  )
}
