import { useMemo, useState } from 'react'
import { z } from 'zod'
import { Pencil, Plus, Power } from 'lucide-react'
import PageHeader from '../../components/ui/PageHeader'
import Button from '../../components/ui/Button'
import Badge from '../../components/ui/Badge'
import DataTable from '../../components/ui/DataTable'
import FormModal from '../../components/ui/FormModal'
import ActionDialog from '../../components/ui/ActionDialog'
import { useAuth } from '../../hooks/useAuth'
import { useLiveData } from '../../hooks/useLiveData'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { officerService } from '../../services/officerService'
import { applicationService } from '../../services/applicationService'
import PermissionMatrix from '../../components/admin/PermissionMatrix'
import { orgService } from '../../services/orgService'
import { ROLES, ROLE_LABELS, ADMIN_ROLES } from '../../constants/roles'
import { useI18n } from '../../i18n/I18nContext'
import { tr } from '../../i18n/translate'

const makeSchema = (isNew) => z.object({
  name: z.string().trim().min(2, 'Name is required'),
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email address'),
  role: z.enum(ADMIN_ROLES),
  departmentId: z.string(), officeId: z.string(),
  password: isNew ? z.string().min(6, 'Demo password must be at least 6 characters') : z.string(),
  active: z.boolean(),
})

export default function OfficersPage() {
  const { t } = useI18n()
  useDocumentTitle('Officer Management')
  const { user } = useAuth()
  const officers = useLiveData(officerService.list)
  const depts = useLiveData(orgService.getDepartments)
  const offices = useLiveData(orgService.getOffices)
  const apps = useLiveData(applicationService.list)
  const [q, setQ] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [editing, setEditing] = useState(undefined)
  const [dialog, setDialog] = useState(null)
  const [flash, setFlash] = useState('')

  const fields = useMemo(() => [
    { name: 'name', label: t('Full name') }, { name: 'email', label: t('Email (login)'), type: 'email' },
    { name: 'password', label: editing ? t('New password (leave blank to keep)') : t('Demo password'), type: 'password', hint: t('Demo only — stored as plain text in LocalStorage.') },
    { name: 'role', label: t('Role'), type: 'select', options: ADMIN_ROLES.map((r) => ({ value: r, label: t(ROLE_LABELS[r]) })) },
    { name: 'departmentId', label: t('Department'), type: 'select', showIf: (v) => v.role === ROLES.DEPARTMENT_OFFICER, options: [{ value: '', label: t('Select department…') }, ...depts.map((d) => ({ value: d.id, label: tr(d.name) }))] },
    { name: 'officeId', label: t('Office'), type: 'select', showIf: (v) => v.role === ROLES.OFFICE_OFFICER, options: [{ value: '', label: t('Select office…') }, ...offices.map((o) => ({ value: o.id, label: tr(o.name) }))] },
    { name: 'active', label: t('Account active'), type: 'checkbox' },
  ], [editing, depts, offices])
  const initial = useMemo(() => editing ? { ...editing, departmentId: editing.departmentId ?? '', officeId: editing.officeId ?? '', password: '', active: editing.active !== false } : { name: '', email: '', password: '', role: ROLES.DEPARTMENT_OFFICER, departmentId: '', officeId: '', active: true }, [editing])

  const unit = (o) => tr((o.role === ROLES.DEPARTMENT_OFFICER ? orgService.getDepartment(o.departmentId)?.name : o.role === ROLES.OFFICE_OFFICER ? orgService.getOffice(o.officeId)?.name : 'All') ?? '—')
  const toggle = (o) => setDialog({ title: o.active === false ? t('Activate account') : t('Deactivate account'), description: `${o.name} ${o.active === false ? 'will be able to sign in again.' : 'will no longer be able to sign in.'}`, confirmLabel: o.active === false ? t('Activate') : t('Deactivate'), tone: o.active === false ? 'primary' : 'danger', success: t('Account updated.'), onSubmit: () => officerService.setActive(o.id, o.active === false, user) })

  const columns = [
    { key: 'name', header: t('Name'), render: (o) => <>{o.name}<span className="block text-xs text-muted">{o.email}</span></> },
    { key: 'role', header: t('Role'), render: (o) => t(ROLE_LABELS[o.role]) },
    { key: 'unit', header: t('Department / Office'), render: unit },
    { key: 'work', header: t('Workload'), render: (o) => {
      const isOpenApp = (a) => !['completed', 'rejected'].includes(a.status)
      const mine = apps.filter((a) => a.assignedOfficerId === o.id && isOpenApp(a)).length
      const unitType = o.role === ROLES.DEPARTMENT_OFFICER ? 'department' : o.role === ROLES.OFFICE_OFFICER ? 'office' : null
      const unitId = o.departmentId ?? o.officeId
      const queue = unitType ? apps.filter((a) => a.assignedTo?.type === unitType && a.assignedTo.id === unitId && isOpenApp(a)).length : null
      return <>{mine} {t('assigned')}{queue !== null && <span className="block text-xs text-muted">{t('Unit queue:')} {queue}</span>}</>
    } },
    { key: 'st', header: t('Status'), render: (o) => <Badge tone={o.active === false ? 'neutral' : 'ok'}>{o.active === false ? t('Inactive') : t('Active')}</Badge> },
    { key: 'act', header: <span className="sr-only">{t('Actions')}</span>, render: (o) => (
      <div className="flex gap-1">
        <Button size="sm" variant="ghost" onClick={() => setEditing(o)} aria-label={t('Edit {0}', [o.name])}><Pencil className="h-4 w-4" aria-hidden="true" />{t('Edit')}</Button>
        <Button size="sm" variant="ghost" onClick={() => toggle(o)} aria-label={t(o.active === false ? 'Activate {0}' : 'Deactivate {0}', [o.name])}><Power className="h-4 w-4" aria-hidden="true" />{o.active === false ? t('Activate') : t('Deactivate')}</Button>
      </div>) },
  ]

  return (
    <section>
      <PageHeader title={t('Officer Management')} description={t('Create demo officer accounts and assign them to departments or offices.')} actions={<Button onClick={() => setEditing(null)}><Plus className="h-4 w-4" aria-hidden="true" />{t('Create officer')}</Button>} />
      {flash && <p role="status" className="mb-4 border-l-4 border-ok bg-green-50 px-4 py-2 text-sm text-ok">{flash}</p>}
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="w-full sm:w-72"><label htmlFor="o-q" className="sr-only">{t('Search officers')}</label><input id="o-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Search name or email')} className="field-input" /></div>
        <div><label htmlFor="o-role" className="sr-only">{t('Role')}</label><select id="o-role" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="field-input"><option value="">{t('All roles')}</option>{ADMIN_ROLES.map((r) => <option key={r} value={r}>{t(ROLE_LABELS[r])}</option>)}</select></div>
      </div>
      <DataTable caption="Officers" columns={columns} rows={officers.filter((o) => (!roleFilter || o.role === roleFilter) && (!q.trim() || `${o.name} ${o.email}`.toLowerCase().includes(q.trim().toLowerCase())))} empty="No officers match" />
      <div className="mt-8"><PermissionMatrix /></div>
      <FormModal open={editing !== undefined} title={editing ? t('Edit officer') : t('Create officer')} schema={makeSchema(!editing)} fields={fields} initial={initial}
        onClose={() => setEditing(undefined)} submitLabel={editing ? t('Save changes') : t('Create officer')}
        onSubmit={(v) => { officerService.save({ ...v, id: editing?.id }, user); setFlash(editing ? t('Officer updated.') : t('Officer created.')) }} />
      <ActionDialog config={dialog} onClose={() => setDialog(null)} onDone={(m) => m && setFlash(m)} />
    </section>
  )
}
