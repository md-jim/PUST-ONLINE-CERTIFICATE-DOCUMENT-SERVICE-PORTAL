import { useState } from 'react'
import { z } from 'zod'
import { Pencil, Plus } from 'lucide-react'
import PageHeader from '../../components/ui/PageHeader'
import Button from '../../components/ui/Button'
import DataTable from '../../components/ui/DataTable'
import FormModal from '../../components/ui/FormModal'
import { useAuth } from '../../hooks/useAuth'
import { useLiveData } from '../../hooks/useLiveData'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { orgService } from '../../services/orgService'
import { officerService } from '../../services/officerService'
import { applicationService } from '../../services/applicationService'
import { useI18n } from '../../i18n/I18nContext'
import { tr } from '../../i18n/translate'

const deptSchema = z.object({ name: z.string().trim().min(2, 'Department name is required'), facultyId: z.string().min(1, 'Faculty is required') })
const officeSchema = z.object({ name: z.string().trim().min(2, 'Office name is required') })

export default function DepartmentsPage() {
  const { t } = useI18n()
  useDocumentTitle('Department Management')
  const { user } = useAuth()
  const depts = useLiveData(orgService.getDepartments)
  const offices = useLiveData(orgService.getOffices)
  const faculties = useLiveData(orgService.getFaculties)
  const officers = useLiveData(officerService.list)
  const apps = useLiveData(applicationService.list)
  const [dEdit, setDEdit] = useState(undefined)
  const [oEdit, setOEdit] = useState(undefined)
  const [flash, setFlash] = useState('')

  const deptCols = [
    { key: 'name', header: t('Department') },
    { key: 'faculty', header: t('Faculty'), render: (d) => tr(faculties.find((f) => f.id === d.facultyId)?.name ?? '—') },
    { key: 'off', header: t('Officers'), render: (d) => officers.filter((o) => o.departmentId === d.id && o.active !== false).map((o) => o.name).join(', ') || <span className="text-muted">{t('None')}</span> },
    { key: 'apps', header: t('Applications'), render: (d) => apps.filter((a) => a.academic.departmentId === d.id).length },
    { key: 'act', header: <span className="sr-only">{t('Actions')}</span>, render: (d) => <Button size="sm" variant="ghost" onClick={() => setDEdit(d)} aria-label={t('Edit {0}', [tr(d.name)])}><Pencil className="h-4 w-4" aria-hidden="true" />{t('Edit')}</Button> },
  ]
  const officeCols = [
    { key: 'name', header: t('Office') },
    { key: 'off', header: t('Officers'), render: (o) => officers.filter((x) => x.officeId === o.id && x.active !== false).map((x) => x.name).join(', ') || <span className="text-muted">{t('None')}</span> },
    { key: 'tasks', header: t('Open tasks'), render: (o) => apps.filter((a) => a.assignedTo?.type === 'office' && a.assignedTo.id === o.id && !['completed', 'rejected'].includes(a.status)).length },
    { key: 'act', header: <span className="sr-only">{t('Actions')}</span>, render: (o) => <Button size="sm" variant="ghost" onClick={() => setOEdit(o)} aria-label={t('Edit {0}', [tr(o.name)])}><Pencil className="h-4 w-4" aria-hidden="true" />{t('Edit')}</Button> },
  ]

  return (
    <section>
      <PageHeader title={t('Department Management')} description={t('Departments and offices (demo data). Assign officers to them in Officer Management.')} />
      {flash && <p role="status" className="mb-4 border-l-4 border-ok bg-green-50 px-4 py-2 text-sm text-ok">{flash}</p>}
      <div className="mb-3 flex items-center justify-between"><h2 className="text-lg">{t('Departments')}</h2><Button size="sm" onClick={() => setDEdit(null)}><Plus className="h-4 w-4" aria-hidden="true" />{t('Add department')}</Button></div>
      <DataTable caption="Departments" columns={deptCols} rows={depts} empty="No departments" />
      <div className="mb-3 mt-10 flex items-center justify-between"><h2 className="text-lg">{t('Offices')}</h2><Button size="sm" onClick={() => setOEdit(null)}><Plus className="h-4 w-4" aria-hidden="true" />{t('Add office')}</Button></div>
      <DataTable caption="Offices" columns={officeCols} rows={offices} empty="No offices" />

      <FormModal open={dEdit !== undefined} title={dEdit ? t('Edit department') : t('Add department')} schema={deptSchema} initial={dEdit ?? { name: '', facultyId: faculties[0]?.id ?? '' }}
        fields={[{ name: 'name', label: t('Department name') }, { name: 'facultyId', label: t('Faculty'), type: 'select', options: faculties.map((f) => ({ value: f.id, label: tr(f.name) })) }]}
        onClose={() => setDEdit(undefined)} onSubmit={(v) => { orgService.saveDepartment({ ...v, id: dEdit?.id }, user); setFlash(dEdit ? t('Department updated.') : t('Department added.')) }} />
      <FormModal open={oEdit !== undefined} title={oEdit ? t('Edit office') : t('Add office')} schema={officeSchema} initial={oEdit ?? { name: '' }}
        fields={[{ name: 'name', label: t('Office name') }]}
        onClose={() => setOEdit(undefined)} onSubmit={(v) => { orgService.saveOffice({ ...v, id: oEdit?.id }, user); setFlash(oEdit ? t('Office updated.') : t('Office added.')) }} />
    </section>
  )
}
