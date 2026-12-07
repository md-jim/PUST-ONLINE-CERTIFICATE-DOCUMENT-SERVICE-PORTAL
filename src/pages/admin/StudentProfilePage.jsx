import { Link, useParams } from 'react-router-dom'
import { useState } from 'react'
import { ArrowLeft, Pencil, Power } from 'lucide-react'
import PageHeader from '../../components/ui/PageHeader'
import Badge from '../../components/ui/Badge'
import ActionDialog from '../../components/ui/ActionDialog'
import StudentFormModal from '../../components/admin/StudentFormModal'
import Button from '../../components/ui/Button'
import AdminApplicationsTable from '../../components/admin/AdminApplicationRow'
import { EmptyState, LoadingState } from '../../components/ui/States'
import { useAuth } from '../../hooks/useAuth'
import { useLiveData } from '../../hooks/useLiveData'
import { useSimulatedLoad } from '../../hooks/useSimulatedLoad'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { studentService } from '../../services/studentService'
import { applicationService } from '../../services/applicationService'
import { ROLES } from '../../constants/roles'
import { PATHS } from '../../constants/routes'
import { useI18n } from '../../i18n/I18nContext'

export default function StudentProfilePage() {
  const { t } = useI18n()
  const { id } = useParams()
  const { user } = useAuth()
  useDocumentTitle('Student Profile')
  const [editing, setEditing] = useState(false)
  const [dialog, setDialog] = useState(null)
  const [flash, setFlash] = useState('')
  const isSuper = user.role === ROLES.SUPER_ADMIN
  const loading = useSimulatedLoad(id)
  const profile = useLiveData(() => {
    const p = studentService.getProfile(id)
    if (p === undefined) return undefined
    if (!p) return null
    return user.role === ROLES.SUPER_ADMIN || p.departmentId === user.departmentId ? p : null
  })
  const apps = useLiveData(() => applicationService.listScoped(user).filter((a) => a.studentId === id))
  if (loading || profile === undefined) return <LoadingState label={t('Loading student…')} />
  if (!profile) return <EmptyState title={t('Student not found')} text={t('The student does not exist or is outside your department.')} action={<Button to={PATHS.adminStudents} variant="outline">{t('Back to students')}</Button>} />
  const rows = [['Full name', profile.name], ['Roll number', profile.roll], ['Registration number', profile.registration], ['Faculty', profile.faculty], ['Department', profile.department], ['Degree', profile.degree], ['Session', profile.session], ["Father's name", profile.fatherName], ["Mother's name", profile.motherName], ['Email', profile.email], ['Mobile', profile.mobile]]
  return (
    <section>
      <Link to={PATHS.adminStudents} className="mb-4 inline-flex items-center gap-1 text-sm text-brand-700 hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('Students')}</Link>
      <PageHeader title={profile.name} description={isSuper ? t('Student profile — Super Admin can edit or deactivate the account.') : t('Student profile (read-only).')}
        actions={<span className="flex flex-wrap items-center gap-2"><Badge tone={profile.active === false ? 'neutral' : 'ok'}>{profile.active === false ? t('Inactive') : t('Active')}</Badge>
          {isSuper && <>
            <Button size="sm" variant="outline" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" aria-hidden="true" />{t('Edit student')}</Button>
            <Button size="sm" variant="outline" onClick={() => setDialog({ title: profile.active === false ? t('Activate account') : t('Deactivate account'), description: profile.active === false ? t('{0} will be able to sign in again.', [profile.name]) : t('{0} will no longer be able to sign in. Existing applications are kept.', [profile.name]), tone: profile.active === false ? 'primary' : 'danger', confirmLabel: profile.active === false ? t('Activate') : t('Deactivate'), success: t('Account updated.'), onSubmit: () => studentService.setActive(profile.id, profile.active === false, user) })}><Power className="h-4 w-4" aria-hidden="true" />{profile.active === false ? t('Activate') : t('Deactivate')}</Button>
          </>}</span>} />
      {flash && <p role="status" className="mb-4 border-l-4 border-ok bg-green-50 px-4 py-2 text-sm text-ok">{flash}</p>}
      <dl className="mb-8 grid gap-x-8 gap-y-3 border border-line bg-white p-5 text-sm sm:grid-cols-2 lg:grid-cols-3">
        {rows.map(([k, v]) => <div key={k}><dt className="text-muted">{t(k)}</dt><dd className="font-medium">{typeof v === 'string' && v ? t(v) : v || '—'}</dd></div>)}
      </dl>
      <h2 className="mb-3 text-lg">{t('Application history')}</h2>
      <AdminApplicationsTable rows={apps} empty="No applications" emptyText={t('This student has not applied for any document.')} />
      <StudentFormModal open={editing} student={profile} onClose={() => setEditing(false)} onSaved={setFlash} />
      <ActionDialog config={dialog} onClose={() => setDialog(null)} onDone={(m) => m && setFlash(m)} />
    </section>
  )
}
