import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import PageHeader from '../../components/ui/PageHeader'
import StatusBadge from '../../components/ui/StatusBadge'
import Button from '../../components/ui/Button'
import Badge from '../../components/ui/Badge'
import ActionDialog from '../../components/ui/ActionDialog'
import { EmptyState, LoadingState } from '../../components/ui/States'
import ApplicationSummary from '../../components/application/ApplicationSummary'
import OfficeMessages from '../../components/application/OfficeMessages'
import FeeText from '../../components/application/FeeText'
import StageTracker from '../../components/admin/StageTracker'
import AdminHistory from '../../components/admin/AdminHistory'
import PaymentBadge from '../../components/admin/PaymentBadge'
import { useAuth } from '../../hooks/useAuth'
import { useLiveData } from '../../hooks/useLiveData'
import { useSimulatedLoad } from '../../hooks/useSimulatedLoad'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { applicationService } from '../../services/applicationService'
import { applicationActions as A, advanceLabel } from '../../services/applicationActions'
import { can, canView } from '../../services/permissions'
import { officerService } from '../../services/officerService'
import { orgService } from '../../services/orgService'
import { workflowService } from '../../services/workflowService'
import { stageMeta } from '../../constants/workflow'
import { PROCESSING_STATUS, processingLabel } from '../../constants/processing'
import { PAYMENT_META } from '../../constants/payment'
import { ROLES } from '../../constants/roles'
import { STATUS_META } from '../../constants/status'
import { PATHS, adminStudentPath } from '../../constants/routes'
import { departmentName } from '../../utils/lookups'
import { formatDateTime } from '../../utils/format'
import { tr } from '../../i18n/translate'
import { useI18n } from '../../i18n/I18nContext'

const Panel = ({ title, id, children }) => <section aria-labelledby={id} className="border border-line bg-white p-4"><h2 id={id} className="mb-3 text-base">{title}</h2>{children}</section>
const Row = ({ k, v }) => <div className="flex justify-between gap-3 py-1"><dt className="text-muted">{tr(k)}</dt><dd className="text-right font-medium">{typeof v === 'string' ? tr(v) : v}</dd></div>

export default function ApplicationReviewPage() {
  const { t } = useI18n()
  const { id } = useParams()
  const { user } = useAuth()
  useDocumentTitle(`Review ${id}`)
  const loading = useSimulatedLoad(id)
  const app = useLiveData(() => { const a = applicationService.getById(id); return a === undefined ? undefined : (a && canView(user, a) ? a : null) })
  const officers = useLiveData(officerService.list)
  const departments = useLiveData(orgService.getDepartments)
  const offices = useLiveData(orgService.getOffices)
  const [dialog, setDialog] = useState(null)
  const [flash, setFlash] = useState('')
  const [remark, setRemark] = useState('')
  const [remarkError, setRemarkError] = useState('')

  if (loading || app === undefined) return <LoadingState label={t('Loading application…')} />
  if (!app) return <EmptyState title={t('Application not found')} text={t('It does not exist, or it is outside your department/office.')} action={<Button to={PATHS.adminApplications} variant="outline">{t('Back to applications')}</Button>} />

  const ok = (action) => can(user, app, action)
  const open = (cfg) => { setFlash(''); setDialog(cfg) }
  const cur = workflowService.current(app)
  const isSuper = user.role === ROLES.SUPER_ADMIN
  const nextStage = workflowService.next(app)
  const blocked = !isSuper && ((cur?.id === 'clearance' && !app.verification?.clearance?.ok && 'Record a successful clearance verification first.') || (cur?.id === 'office_processing' && !app.verification?.documents?.ok && 'Verify the supporting documents first.') || '')
  const deptBlocked = !isSuper && !app.verification?.academic?.ok ? 'Verify the academic information first.' : ''
  const assignedOfficer = app.assignedOfficerId ? officers.find((o) => o.id === app.assignedOfficerId) ?? null : null
  const eligible = officerService.eligibleFor(app.assignedTo)
  const targets = [...departments.map((d) => ({ value: `department:${d.id}`, label: t('Department: {0}', [tr(d.name)]) })), ...offices.map((o) => ({ value: `office:${o.id}`, label: t('Office: {0}', [o.name]) }))]
    .filter((x) => x.value !== `${app.assignedTo?.type}:${app.assignedTo?.id}`)
  const note = { name: 'note', label: t('Internal remark (optional)'), type: 'textarea' }
  const advFields = [note]
  if (nextStage?.id === 'collection') advFields.push({ name: 'collectionNote', label: t('Collection instructions (shown to the student, optional)'), type: 'textarea' })
  if (!nextStage && cur?.id === 'collection') advFields.unshift({ name: 'collectedBy', label: t('Collected by'), type: 'text', required: true, placeholder: t('Name of the person who collected the document') })

  const addRemark = async (e) => {
    e.preventDefault(); setRemarkError(''); setFlash('')
    try { await A.addRemark(user, app.id, { text: remark }); setRemark(''); setFlash(t('Remark added.')) } catch (err) { setRemarkError(err.message) }
  }

  const btn = (label, onClick, variant = 'outline', extra = {}) => <Button key={label} variant={variant} size="sm" className="w-full justify-start" onClick={onClick} {...extra}>{t(label)}</Button>
  const actions = [
    ok('advance') && btn(advanceLabel(app), () => open({ title: advanceLabel(app), description: t('{0} will move on in its workflow and the student will be notified.', [app.id]), fields: advFields, confirmLabel: t('Confirm'), success: t('Application moved to the next step.'), onSubmit: (v) => A.advance(user, app.id, v) }), 'primary', { disabled: !!blocked, title: t(blocked) || undefined }),
    ok('deptApprove') && btn('Approve (department level)', () => open({ title: t('Approve at department level'), description: t('Confirms the department approves this application. It moves to the next stage and the student is notified.'), fields: [note], confirmLabel: t('Approve'), success: t('Approved at department level.'), onSubmit: (v) => A.deptApprove(user, app.id, { note: v.note }) }), 'primary', { disabled: !!deptBlocked, title: t(deptBlocked) || undefined }),
    ok('recommend') && btn('Recommend…', () => open({ title: t('Recommend'), description: t('Record your recommendation and pass the application on. A rejection is referred to final approval.'), fields: [{ name: 'decision', label: t('Recommendation'), type: 'select', defaultValue: 'approve', options: [{ value: 'approve', label: t('Recommend approval') }, { value: 'reject', label: t('Recommend rejection') }] }, { name: 'note', label: t('Note (required for rejection)'), type: 'textarea' }], confirmLabel: t('Submit recommendation'), success: t('Recommendation recorded.'), onSubmit: (v) => A.recommend(user, app.id, v) })),
    ok('verifyAcademic') && btn(app.verification?.academic?.ok ? 'Academic information verified ✓' : 'Verify academic information', () => open({ title: t('Verify academic information'), description: t('Confirm the student\'s academic details match university records.'), fields: [note], confirmLabel: t('Mark as verified'), success: t('Academic information verified.'), onSubmit: (v) => A.verifyAcademic(user, app.id, { note: v.note }) })),
    ok('clearance') && btn('Verify clearance', () => open({ title: t('Clearance verification'), fields: [{ name: 'result', label: t('Result'), type: 'select', defaultValue: 'verified', options: [{ value: 'verified', label: t('Clearance verified') }, { value: 'issue', label: t('Issue found') }] }, { name: 'note', label: t('Note (required if an issue is found)'), type: 'textarea' }], confirmLabel: t('Record result'), success: t('Clearance result recorded.'), onSubmit: (v) => A.verifyClearance(user, app.id, v) })),
    ok('verifyDocuments') && btn(app.verification?.documents?.ok ? 'Supporting documents verified ✓' : 'Verify supporting documents', () => open({ title: t('Verify supporting documents'), description: t('Review the attached file details and record the result.'), fields: [{ name: 'result', label: t('Result'), type: 'select', defaultValue: 'verified', options: [{ value: 'verified', label: t('Documents verified') }, { value: 'issue', label: t('Issue found') }] }, { name: 'note', label: t('Note (required if an issue is found)'), type: 'textarea' }], confirmLabel: t('Record result'), success: t('Document verification recorded.'), onSubmit: (v) => A.verifyDocuments(user, app.id, v) })),
    ok('processing') && btn('Update processing status', () => open({ title: t('Update document processing'), fields: [{ name: 'status', label: t('Processing status'), type: 'select', defaultValue: app.processing?.status ?? 'in_progress', options: PROCESSING_STATUS.map((x) => ({ value: x.value, label: x.label })) }, { name: 'note', label: t('Note (optional, visible to the student)'), type: 'textarea' }], confirmLabel: t('Update'), success: t('Processing status updated.'), onSubmit: (v) => A.setProcessing(user, app.id, v) })),
    ok('collectionInfo') && btn(app.collection?.instructions ? 'Edit collection details' : 'Record collection details', () => open({ title: t('Collection details'), description: t('Where, when and what the student should bring. Shown to the student.'), fields: [{ name: 'instructions', label: t('Collection details'), type: 'textarea', required: true, defaultValue: app.collection?.instructions ?? '' }], confirmLabel: t('Save'), success: t('Collection details saved.'), onSubmit: (v) => A.setCollection(user, app.id, v) })),
    ok('payment') && app.payment?.status !== 'paid' && btn('Verify payment (placeholder)', () => open({ title: t('Verify payment (placeholder)'), description: t('No real payment is processed. This marks the payment as paid for the demo.'), confirmLabel: t('Mark as paid'), success: t('Payment marked as paid.'), onSubmit: () => A.setPayment(user, app.id, { status: 'paid' }) })),
    ok('payment') && btn('Update payment status', () => open({ title: t('Update payment (placeholder)'), description: t('No real payment is processed.'), fields: [{ name: 'status', label: t('Payment status'), type: 'select', defaultValue: app.payment?.status ?? 'pending', options: Object.entries(PAYMENT_META).map(([v, m]) => ({ value: v, label: m.label })) }, { name: 'method', label: t('Payment method'), type: 'text', defaultValue: app.payment?.method ?? '' }, { name: 'transactionId', label: t('Transaction ID'), type: 'text', defaultValue: app.payment?.transactionId ?? '' }], confirmLabel: t('Save'), success: t('Payment updated.'), onSubmit: (v) => A.setPayment(user, app.id, v) })),
    ok('progress') && btn('Post progress update', () => open({ title: t('Post progress update'), description: t('The student sees this in their application timeline and notifications.'), fields: [{ name: 'note', label: t('Progress note'), type: 'textarea', required: true }], confirmLabel: t('Post update'), success: t('Progress update posted.'), onSubmit: (v) => A.postProgress(user, app.id, v) })),
    ok('correction') && btn('Request correction', () => open({ title: t('Request correction'), description: t('The student sees this message and is asked to reply.'), fields: [{ name: 'message', label: t('Message to student'), type: 'textarea', required: true }], confirmLabel: t('Send request'), success: t('Correction requested.'), onSubmit: (v) => A.requestCorrection(user, app.id, v) })),
    ok('approve') && btn('Approve application', () => open({ title: t('Approve application'), description: t('The student will be notified that the application is approved.'), fields: [note], confirmLabel: t('Approve'), success: t('Application approved.'), onSubmit: (v) => A.approve(user, app.id, { note: v.note }) }), 'primary'),
    ok('reject') && btn('Reject application', () => open({ title: t('Reject application'), description: t('This is visible to the student.'), tone: 'danger', fields: [{ name: 'reason', label: t('Reason for rejection'), type: 'textarea', required: true }], confirmLabel: t('Reject'), success: t('Application rejected.'), onSubmit: (v) => A.reject(user, app.id, v) }), 'danger'),
    ok('assign') && eligible.some((o) => o.id === user.id) && app.assignedOfficerId !== user.id && btn('Assign to me', () => open({ title: t('Assign to me'), description: t('{0} will be shown as assigned to you.', [app.id]), confirmLabel: t('Assign to me'), success: t('Assigned to you.'), onSubmit: () => A.assign(user, app.id, { officerId: user.id }) }), 'outline'),
    ok('assign') && btn('Assign to officer', () => open({ title: t('Assign to officer'), fields: [{ name: 'officerId', label: t('Officer'), type: 'select', defaultValue: app.assignedOfficerId ?? '', options: [{ value: '', label: t('Unassigned') }, ...eligible.map((o) => ({ value: o.id, label: o.name }))] }], confirmLabel: t('Save assignment'), success: t('Assignment updated.'), onSubmit: (v) => A.assign(user, app.id, v) })),
    ok('forward') && btn('Forward to another office/department', () => open({ title: t('Forward application'), fields: [{ name: 'target', label: t('Forward to'), type: 'select', required: true, defaultValue: '', options: [{ value: '', label: t('Select…') }, ...targets] }, note], confirmLabel: t('Forward'), success: t('Application forwarded.'), onSubmit: (v) => A.forward(user, app.id, v) })),
    ok('message') && btn('Message student', () => open({ title: t('Message student'), fields: [{ name: 'text', label: t('Message'), type: 'textarea', required: true }], confirmLabel: t('Send'), success: t('Message sent to the student.'), onSubmit: (v) => A.messageStudent(user, app.id, v) })),
    ok('updateStatus') && btn('Update status (manual)', () => open({ title: t('Update status'), description: t('Manual override — recorded in the history and audit log.'), fields: [{ name: 'status', label: t('New status'), type: 'select', defaultValue: app.status, options: Object.entries(STATUS_META).filter(([k]) => k !== 'draft').map(([k, m]) => ({ value: k, label: m.label })) }, note], confirmLabel: t('Update status'), success: t('Status updated.'), onSubmit: (v) => A.updateStatus(user, app.id, v) })),
  ].filter(Boolean)

  return (
    <section>
      <Link to={PATHS.adminApplications} className="mb-4 inline-flex items-center gap-1 text-sm text-brand-700 hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('Applications')}</Link>
      <PageHeader title={`${app.id} — ${applicationService.serviceLabel(app)}`}
        description={<>{t('Student:')} <Link className="text-brand-700 hover:underline" to={adminStudentPath(app.studentId)}>{app.applicant.fullName}</Link> ({app.applicant.roll}) · {departmentName(app.academic.departmentId)}</>}
        actions={<StatusBadge status={app.status} />} />

      {flash && <p role="status" className="mb-4 border-l-4 border-ok bg-green-50 px-4 py-2 text-sm text-ok">{flash}</p>}
      {app.flags?.studentReplied && (
        <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-2 border-l-4 border-amber-400 bg-amber-50 px-4 py-2 text-sm text-warn">
          <span>{t('The student has replied — see Messages below.')}</span>
          {ok('ackReply') && <Button size="sm" variant="outline" onClick={async () => { await A.ackReply(user, app.id); setFlash(t('Marked as read.')) }}>{t('Mark reply as read')}</Button>}
        </div>
      )}

      {app.recommendation && (
        <p role="status" className="mb-4 border-l-4 border-brand-500 bg-brand-50 px-4 py-2 text-sm text-brand-900">
          {t('Recommendation from')} {app.recommendation.unit}: <b>{app.recommendation.decision === 'approve' ? t('Approve') : t('Reject')}</b>{app.recommendation.note ? ` — ${app.recommendation.note}` : ''} ({app.recommendation.by})
        </p>
      )}
      <div className="grid gap-6 lg:grid-cols-[1.9fr_1fr]">
        <div className="min-w-0 space-y-8">
          <Panel id="wf" title={t('Workflow')}>
            <StageTracker app={app} />
            <p className="mt-3 text-sm text-muted">{t('Current stage:')} <b>{cur ? t(stageMeta(cur.id).label) : t('Completed')}</b> {t('· With:')} <b>{tr(app.assignedTo?.name)}</b></p>
          </Panel>
          <div><h2 className="mb-3 text-lg">{t('Application information')}</h2><ApplicationSummary personal={app.applicant} academic={app.academic} items={app.items} files={app.files} /></div>
          <Panel id="msg" title={t('Messages with student')}>
            <OfficeMessages messages={app.messages} viewer="admin" />
          </Panel>
          <Panel id="hist" title={t('Workflow history')}><AdminHistory entries={app.history} /></Panel>
        </div>

        <aside className="space-y-6">
          <Panel id="act" title={t('Actions')}>
            {actions.length ? <div className="space-y-2">{actions}</div> : <p className="text-sm text-muted">{t('No actions are available to you for this application at this stage.')}</p>}
            {blocked && ok('advance') && <p className="mt-2 text-xs text-warn">{t(blocked)}</p>}
          </Panel>
          <Panel id="ver" title={t('Assignment & verification')}>
            <dl className="divide-y divide-line text-sm">
              <Row k="Currently with" v={app.assignedTo?.name} />
              <Row k="Assigned officer" v={assignedOfficer?.name ?? 'Unassigned'} />
              <Row k="Academic info" v={app.verification?.academic?.ok ? <Badge tone="ok">{t('Verified')}</Badge> : <Badge>{t('Not verified')}</Badge>} />
              <Row k="Clearance" v={app.verification?.clearance ? <Badge tone={app.verification.clearance.ok ? 'ok' : 'danger'}>{app.verification.clearance.ok ? t('Verified') : t('Issue')}</Badge> : <Badge>{t('Not checked')}</Badge>} />
              <Row k="Department approval" v={app.verification?.departmentApproval?.ok ? <Badge tone="ok">{t('Approved')}</Badge> : <Badge>{t('Pending')}</Badge>} />
              <Row k="Documents" v={app.verification?.documents ? <Badge tone={app.verification.documents.ok ? 'ok' : 'danger'}>{app.verification.documents.ok ? t('Verified') : t('Issue')}</Badge> : <Badge>{t('Not checked')}</Badge>} />
              <Row k="Processing" v={app.processing ? processingLabel(app.processing.status) : '—'} />
              <Row k="Collection" v={app.collection ? (app.collection.status === 'collected' ? `Collected by ${app.collection.collectedBy}` : 'Ready for hand-over') : '—'} />
              <Row k="Submitted" v={formatDateTime(app.createdAt)} />
            </dl>
          </Panel>
          <Panel id="pay" title={t('Payment')}>
            <dl className="divide-y divide-line text-sm">
              <Row k="Status" v={<PaymentBadge status={app.payment?.status} />} />
              <Row k="Amount" v={<FeeText amount={app.payment?.amount} currency={app.payment?.currency} />} />
              <Row k="Method" v={app.payment?.method ?? '—'} />
              <Row k="Transaction ID" v={app.payment?.transactionId ?? '—'} />
            </dl>
          </Panel>
          <Panel id="rem" title={t('Office remarks')}>
            <form onSubmit={addRemark} noValidate className="space-y-2">
              <label htmlFor="remark" className="sr-only">{t('New office remark')}</label>
              <textarea id="remark" rows={3} maxLength={1000} value={remark} onChange={(e) => setRemark(e.target.value)} placeholder={t('Internal remark (not visible to the student)')} className="field-input" />
              {remarkError && <p role="alert" className="text-sm text-danger">{remarkError}</p>}
              <Button type="submit" size="sm">{t('Add remark')}</Button>
            </form>
            <ul className="mt-4 space-y-2 text-sm">
              {app.history.filter((h) => h.remark).sort((a, b) => b.at.localeCompare(a.at)).map((h) => (
                <li key={h.id} className="border-l-2 border-brand-200 pl-3"><p>{t(h.remark)}</p><p className="text-xs text-muted">{tr(h.actor?.name)} · {formatDateTime(h.at)}</p></li>
              ))}
            </ul>
          </Panel>
        </aside>
      </div>
      <ActionDialog config={dialog} onClose={() => setDialog(null)} onDone={(msg) => msg && setFlash(msg)} />
    </section>
  )
}
