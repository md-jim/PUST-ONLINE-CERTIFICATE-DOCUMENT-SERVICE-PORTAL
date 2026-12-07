import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import PageHeader from '../../components/ui/PageHeader'
import Button from '../../components/ui/Button'
import Badge from '../../components/ui/Badge'
import StudentFormModal from '../../components/admin/StudentFormModal'
import DataTable from '../../components/ui/DataTable'
import { LoadingState } from '../../components/ui/States'
import { useAuth } from '../../hooks/useAuth'
import { useLiveData } from '../../hooks/useLiveData'
import { useSimulatedLoad } from '../../hooks/useSimulatedLoad'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { studentService } from '../../services/studentService'
import { applicationService } from '../../services/applicationService'
import { ROLES } from '../../constants/roles'
import { adminStudentPath } from '../../constants/routes'
import { departmentName } from '../../utils/lookups'
import { useI18n } from '../../i18n/I18nContext'

export default function StudentsPage() {
  const { t } = useI18n()
  useDocumentTitle('Student Management')
  const { user } = useAuth()
  const loading = useSimulatedLoad()
  const students = useLiveData(studentService.list)
  const apps = useLiveData(applicationService.list)
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const [flash, setFlash] = useState('')
  const isSuper = user.role === ROLES.SUPER_ADMIN
  const rows = useMemo(() => {
    const term = q.trim().toLowerCase()
    return students.filter((s) => (user.role === ROLES.SUPER_ADMIN || s.departmentId === user.departmentId) && (!term || `${s.name} ${s.roll} ${s.registration} ${s.email}`.toLowerCase().includes(term)))
      .map((s) => ({ ...s, count: apps.filter((a) => a.studentId === s.id).length }))
  }, [students, apps, q, user])
  if (loading) return <LoadingState label={t('Loading students…')} />
  const columns = [
    { key: 'name', header: t('Name'), render: (s) => <Link className="font-medium text-brand-700 hover:underline" to={adminStudentPath(s.id)}>{s.name}</Link> },
    { key: 'roll', header: t('Roll number') }, { key: 'registration', header: t('Registration') },
    { key: 'dept', header: t('Department'), render: (s) => departmentName(s.departmentId) },
    { key: 'email', header: t('Email') }, { key: 'count', header: t('Applications') },
    { key: 'st', header: t('Status'), render: (s) => <Badge tone={s.active === false ? 'neutral' : 'ok'}>{s.active === false ? t('Inactive') : t('Active')}</Badge> },
  ]
  return (
    <section>
      <PageHeader title={t('Student Management')} description={isSuper ? t('Create, edit and deactivate demo student accounts.') : t('Students of your department (view only).')}
        actions={isSuper && <Button onClick={() => setAdding(true)}><Plus className="h-4 w-4" aria-hidden="true" />{t('Add student')}</Button>} />
      {flash && <p role="status" className="mb-4 border-l-4 border-ok bg-green-50 px-4 py-2 text-sm text-ok">{flash}</p>}
      <div className="mb-4 w-full sm:w-80"><label htmlFor="stu-q" className="sr-only">{t('Search students')}</label><input id="stu-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Search name, roll, registration or email')} className="field-input" /></div>
      <DataTable caption="Students" columns={columns} rows={rows} empty="No students found" />
      <StudentFormModal open={adding} student={null} onClose={() => setAdding(false)} onSaved={setFlash} />
    </section>
  )
}
