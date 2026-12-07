import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../../components/ui/PageHeader'
import DataTable from '../../components/ui/DataTable'
import Pagination from '../../components/ui/Pagination'
import { LoadingState } from '../../components/ui/States'
import { useLiveData } from '../../hooks/useLiveData'
import { useSimulatedLoad } from '../../hooks/useSimulatedLoad'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { auditService } from '../../services/auditService'
import { STATUS_META } from '../../constants/status'
import { ROLE_LABELS } from '../../constants/roles'
import { adminApplicationPath } from '../../constants/routes'
import { formatDateTime } from '../../utils/format'
import { useI18n } from '../../i18n/I18nContext'
import { tr } from '../../i18n/translate'

const PAGE = 12
const st = (k) => tr(STATUS_META[k]?.label ?? k)

export default function AuditLogsPage() {
  const { t } = useI18n()
  useDocumentTitle('Audit Logs')
  const loading = useSimulatedLoad()
  const logs = useLiveData(auditService.list)
  const [q, setQ] = useState(''); const [page, setPage] = useState(1)
  const rows = useMemo(() => { const term = q.trim().toLowerCase(); return logs.filter((l) => !term || `${l.actor?.name} ${l.action} ${l.applicationId ?? ''} ${l.details ?? ''}`.toLowerCase().includes(term)) }, [logs, q])
  if (loading) return <LoadingState label={t('Loading audit logs…')} />
  const pages = Math.max(1, Math.ceil(rows.length / PAGE)); const p = Math.min(page, pages)
  const columns = [
    { key: 'at', header: t('Date & time'), render: (l) => formatDateTime(l.at), className: 'whitespace-nowrap' },
    { key: 'actor', header: t('Actor'), render: (l) => <>{tr(l.actor?.name)}<span className="block text-xs text-muted">{t(ROLE_LABELS[l.actor?.role] ?? l.actor?.role ?? 'System')}</span></> },
    { key: 'action', header: t('Action') },
    { key: 'app', header: t('Application'), render: (l) => l.applicationId ? <Link className="text-brand-700 hover:underline" to={adminApplicationPath(l.applicationId)}>{l.applicationId}</Link> : <span className="text-muted">{l.entity?.type ?? '—'}</span> },
    { key: 'chg', header: t('Status change'), render: (l) => l.newStatus ? `${l.prevStatus ? st(l.prevStatus) : '—'} → ${st(l.newStatus)}` : '—' },
    { key: 'det', header: t('Details'), render: (l) => <span className="block max-w-xs truncate text-muted" title={t(l.details)}>{l.details ? t(l.details) : '—'}</span> },
  ]
  return (
    <section>
      <PageHeader title={t('Audit Logs')} description={t('Every action taken in the portal, newest first.')} />
      <div className="mb-4 w-full sm:w-80"><label htmlFor="al-q" className="sr-only">{t('Search audit logs')}</label><input id="al-q" type="search" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} placeholder={t('Search actor, action, application or details')} className="field-input" /></div>
      <DataTable caption="Audit logs" columns={columns} rows={rows.slice((p - 1) * PAGE, p * PAGE)} empty="No log entries match" />
      <Pagination page={p} pages={pages} total={rows.length} onChange={setPage} />
    </section>
  )
}
