import { Link } from 'react-router-dom'
import StatusBadge from '../ui/StatusBadge'
import Badge from '../ui/Badge'
import DataTable from '../ui/DataTable'
import { applicationService } from '../../services/applicationService'
import { officerService } from '../../services/officerService'
import { departmentName } from '../../utils/lookups'
import { formatDate } from '../../utils/format'
import { adminApplicationPath } from '../../constants/routes'
import { useI18n } from '../../i18n/I18nContext'
import { tr } from '../../i18n/translate'

const handler = (a) => {
  const o = a.assignedOfficerId ? officerService.get(a.assignedOfficerId) : null
  return <>{tr(a.assignedTo?.name)}{o ? <span className="block text-xs text-muted">{tr('Officer:')} {o.name}</span> : <span className="block text-xs text-muted">{tr('Unassigned')}</span>}</>
}

/** Shared applications table (list pages + dashboard). */
export default function AdminApplicationsTable({ rows, empty = 'No applications found.', emptyText }) {
  const { t } = useI18n()
  const columns = [
    { key: 'id', header: t('Application ID'), render: (a) => <span className="font-medium text-brand-900">{a.id}{a.flags?.studentReplied && <Badge tone="warn" className="ml-2">{t('New reply')}</Badge>}</span> },
    { key: 'student', header: t('Student'), render: (a) => <>{a.applicant.fullName}<span className="block text-xs text-muted">{a.applicant.roll}</span></> },
    { key: 'dept', header: t('Department'), render: (a) => departmentName(a.academic.departmentId) },
    { key: 'docs', header: t('Documents'), render: (a) => applicationService.serviceLabel(a) },
    { key: 'status', header: t('Status'), render: (a) => <StatusBadge status={a.status} /> },
    { key: 'handler', header: t('With'), render: handler },
    { key: 'date', header: t('Submitted'), render: (a) => formatDate(a.createdAt), className: 'whitespace-nowrap' },
    { key: 'view', header: <span className="sr-only">{t('Actions')}</span>, render: (a) => <Link to={adminApplicationPath(a.id)} className="font-medium text-brand-700 hover:underline">{t('View')}<span className="sr-only"> {a.id}</span></Link> },
  ]
  const card = (a) => (
    <>
      <div className="flex items-start justify-between gap-2"><span className="font-semibold text-brand-900">{a.id}</span><StatusBadge status={a.status} /></div>
      <p className="mt-1">{a.applicant.fullName} · {a.applicant.roll}</p>
      <p className="text-muted">{applicationService.serviceLabel(a)}</p>
      <p className="text-xs text-muted">{departmentName(a.academic.departmentId)} · {formatDate(a.createdAt)}</p>
      <Link to={adminApplicationPath(a.id)} className="mt-2 inline-block font-medium text-brand-700 hover:underline">{t('View application')}</Link>
    </>
  )
  return <DataTable caption="Applications" columns={columns} rows={rows} empty={empty} emptyText={emptyText} card={card} />
}
