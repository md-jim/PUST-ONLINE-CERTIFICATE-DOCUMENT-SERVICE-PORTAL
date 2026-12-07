import { useMemo, useState } from 'react'
import PageHeader from '../../components/ui/PageHeader'
import AdminApplicationsTable from '../../components/admin/AdminApplicationRow'
import Pagination from '../../components/ui/Pagination'
import { LoadingState } from '../../components/ui/States'
import { useAuth } from '../../hooks/useAuth'
import { useLiveData } from '../../hooks/useLiveData'
import { useSimulatedLoad } from '../../hooks/useSimulatedLoad'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { applicationService } from '../../services/applicationService'
import { isPendingQueue } from '../../services/reportService'
import { getServices } from '../../services/serviceCatalog'
import { orgService } from '../../services/orgService'
import { withMyUnit } from '../../services/permissions'
import { STATUS_META } from '../../constants/status'
import { ROLES } from '../../constants/roles'
import { useI18n } from '../../i18n/I18nContext'
import { tr } from '../../i18n/translate'

const PAGE_SIZE = 10
const MODES = {
  all: { title: { default: 'All Applications', department_officer: 'Department Applications', office_officer: 'Office Tasks' }, text: 'Search, filter and open any application in your scope.' },
  new: { title: { default: 'New Applications' }, text: 'Submitted applications that no one has accepted yet.' },
  pending: { title: { default: 'Pending Applications' }, text: 'Applications in review that have no officer assigned.' },
}

export default function ApplicationsListPage({ mode = 'all' }) {
  const { t, nameOf } = useI18n()
  const { user } = useAuth()
  const m = MODES[mode]
  const title = m.title[user.role] ?? m.title.default
  useDocumentTitle(title)
  const loading = useSimulatedLoad(mode)
  const all = useLiveData(() => applicationService.listScoped(user))
  const departments = useLiveData(orgService.getDepartments)
  const services = useLiveData(getServices)
  const [f, setF] = useState({ q: '', dept: '', doc: '', status: '', view: 'all' })
  const [page, setPage] = useState(1)
  const set = (k) => (e) => { setF((x) => ({ ...x, [k]: e.target.value })); setPage(1) }

  const rows = useMemo(() => {
    const term = f.q.trim().toLowerCase()
    return all.filter((a) =>
      (mode !== 'new' || a.status === 'submitted') && (mode !== 'pending' || isPendingQueue(a)) &&
      (!term || `${a.id} ${a.applicant.roll} ${a.applicant.fullName}`.toLowerCase().includes(term)) &&
      (!f.dept || a.academic.departmentId === f.dept) && (!f.doc || a.items.some((i) => i.serviceSlug === f.doc)) && (!f.status || a.status === f.status) &&
      (f.view === 'all' || (f.view === 'unit' && withMyUnit(user, a) && user.role !== ROLES.SUPER_ADMIN) || (f.view === 'mine' && a.assignedOfficerId === user.id) || (f.view === 'unassigned' && !a.assignedOfficerId)))
  }, [all, f, mode, user])

  if (loading) return <LoadingState label={t('Loading applications…')} />
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const shown = rows.slice((Math.min(page, pages) - 1) * PAGE_SIZE, Math.min(page, pages) * PAGE_SIZE)
  const sel = 'field-input'
  const views = [['all', 'All'], ...(user.role !== ROLES.SUPER_ADMIN ? [['unit', 'With my unit']] : []), ['mine', 'Assigned to me'], ['unassigned', 'Unassigned']]

  return (
    <section>
      <PageHeader title={title} description={m.text} />
      <form onSubmit={(e) => e.preventDefault()} className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5" role="search" aria-label={t('Filter applications')}>
        <div className="lg:col-span-2">
          <label htmlFor="f-q" className="sr-only">{t('Search by Application ID, roll number or name')}</label>
          <input id="f-q" type="search" value={f.q} onChange={set('q')} placeholder={t('Search Application ID, roll number or name')} className={sel} />
        </div>
        {user.role !== ROLES.DEPARTMENT_OFFICER && (
          <div><label htmlFor="f-dept" className="sr-only">{t('Department')}</label>
            <select id="f-dept" value={f.dept} onChange={set('dept')} className={sel}><option value="">{t('All departments')}</option>{departments.map((d) => <option key={d.id} value={d.id}>{tr(d.name)}</option>)}</select></div>
        )}
        <div><label htmlFor="f-doc" className="sr-only">{t('Document type')}</label>
          <select id="f-doc" value={f.doc} onChange={set('doc')} className={sel}><option value="">{t('All document types')}</option>{services.map((s) => <option key={s.slug} value={s.slug}>{nameOf(s)}</option>)}</select></div>
        <div><label htmlFor="f-status" className="sr-only">{t('Status')}</label>
          <select id="f-status" value={f.status} onChange={set('status')} className={sel}><option value="">{t('All statuses')}</option>{Object.entries(STATUS_META).filter(([k]) => k !== 'draft').map(([k, v]) => <option key={k} value={k}>{t(v.label)}</option>)}</select></div>
      </form>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label={t('Assignment filter')}>
        {views.map(([v, label]) => (
          <button key={v} type="button" aria-pressed={f.view === v} onClick={() => { setF((x) => ({ ...x, view: v })); setPage(1) }}
            className={`rounded-md border px-3 py-1.5 text-sm ${f.view === v ? 'border-brand-700 bg-brand-700 text-white' : 'border-line bg-white hover:bg-brand-50'}`}>{t(label)}</button>
        ))}
      </div>
      <AdminApplicationsTable rows={shown} empty="No applications match your filters" emptyText={t('Try clearing the search or filters.')} />
      <Pagination page={Math.min(page, pages)} pages={pages} total={rows.length} onChange={setPage} />
    </section>
  )
}
