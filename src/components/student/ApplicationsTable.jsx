import { Link } from 'react-router-dom'
import StatusBadge from '../ui/StatusBadge'
import { applicationService } from '../../services/applicationService'
import { PATHS } from '../../constants/routes'
import { formatDate } from '../../utils/format'
import { useI18n } from '../../i18n/I18nContext'

const detailsPath = (id) => `${PATHS.studentApplications}/${id}`

/** Table on ≥ md screens, stacked cards on small screens. */
export default function ApplicationsTable({ applications }) {
  const { t } = useI18n()
  return (
    <>
      <div className="relative hidden overflow-x-auto border border-line bg-white md:block">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{t('Applications')}</caption>
          <thead className="bg-surface text-muted">
            <tr>{['Application ID', 'Document type', 'Submitted', 'Status', ''].map((h, i) => <th key={i} scope="col" className="px-4 py-2 font-medium">{h || <span className="sr-only">{t('Actions')}</span>}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-line">
            {applications.map((a) => (
              <tr key={a.id}>
                <td className="px-4 py-3 font-medium text-brand-900">{a.id}</td>
                <td className="px-4 py-3">{applicationService.serviceLabel(a)}</td>
                <td className="px-4 py-3 text-muted">{formatDate(a.createdAt)}</td>
                <td className="px-4 py-3"><StatusBadge status={a.status} /></td>
                <td className="px-4 py-3 text-right"><Link to={detailsPath(a.id)} className="font-medium text-brand-700 hover:underline">{t('View details')}<span className="sr-only"> {t('for {0}', [a.id])}</span></Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="space-y-3 md:hidden">
        {applications.map((a) => (
          <li key={a.id} className="border border-line bg-white p-4 text-sm">
            <div className="flex items-start justify-between gap-2"><span className="font-semibold text-brand-900">{a.id}</span><StatusBadge status={a.status} /></div>
            <p className="mt-1">{applicationService.serviceLabel(a)}</p>
            <p className="text-xs text-muted">{t('Submitted')} {formatDate(a.createdAt)}</p>
            <Link to={detailsPath(a.id)} className="mt-2 inline-block font-medium text-brand-700 hover:underline">{t('View details')}</Link>
          </li>
        ))}
      </ul>
    </>
  )
}
