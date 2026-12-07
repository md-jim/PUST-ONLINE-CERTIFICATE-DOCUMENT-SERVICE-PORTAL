import { useMemo } from 'react'
import { z } from 'zod'
import FormModal from '../ui/FormModal'
import { useAuth } from '../../hooks/useAuth'
import { useLiveData } from '../../hooks/useLiveData'
import { orgService } from '../../services/orgService'
import { studentService } from '../../services/studentService'
import { useI18n } from '../../i18n/I18nContext'
import { tr } from '../../i18n/translate'

const MOBILE = /^(\+?88)?01[3-9]\d{8}$/
const makeSchema = (isNew) => z.object({
  name: z.string().trim().min(2, 'Full name is required'),
  roll: z.string().trim().min(1, 'Roll number is required'),
  registration: z.string().trim().min(1, 'Registration number is required'),
  departmentId: z.string().min(1, 'Department is required'),
  degree: z.string().trim().min(2, 'Degree is required'),
  session: z.string().trim().min(2, 'Session is required'),
  fatherName: z.string().trim(), motherName: z.string().trim(),
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email address'),
  mobile: z.string().trim().regex(MOBILE, 'Enter a valid Bangladeshi mobile number, e.g. 01XXXXXXXXX'),
  password: isNew ? z.string().min(6, 'Demo password must be at least 6 characters') : z.string(),
  active: z.boolean(),
})

/** Super Admin create/edit form for demo student accounts. `student` = null → create. */
export default function StudentFormModal({ open, student, onClose, onSaved }) {
  const { t } = useI18n()
  const { user } = useAuth()
  const depts = useLiveData(orgService.getDepartments)
  const fields = useMemo(() => [
    { name: 'name', label: t('Full name') }, { name: 'roll', label: t('Roll number') }, { name: 'registration', label: t('Registration number') },
    { name: 'departmentId', label: t('Department'), type: 'select', options: [{ value: '', label: t('Select department…') }, ...depts.map((d) => ({ value: d.id, label: tr(d.name) }))] },
    { name: 'degree', label: t('Degree') }, { name: 'session', label: t('Session') },
    { name: 'fatherName', label: t('Father\'s name') }, { name: 'motherName', label: t('Mother\'s name') },
    { name: 'email', label: t('Email'), type: 'email' }, { name: 'mobile', label: t('Mobile number') },
    { name: 'password', label: student ? t('New password (leave blank to keep)') : t('Demo password'), type: 'password', hint: t('Demo only — stored as plain text in LocalStorage.') },
    { name: 'active', label: t('Account active (can sign in)'), type: 'checkbox' },
  ], [depts, student])
  const initial = useMemo(() => student
    ? { ...student, fatherName: student.fatherName ?? '', motherName: student.motherName ?? '', password: '', active: student.active !== false }
    : { name: '', roll: '', registration: '', departmentId: '', degree: '', session: '', fatherName: '', motherName: '', email: '', mobile: '', password: '', active: true }, [student])
  return (
    <FormModal open={open} wide title={student ? t('Edit {0}', [student.name]) : t('Add student')} schema={makeSchema(!student)} fields={fields} initial={initial}
      submitLabel={student ? t('Save changes') : t('Add student')} onClose={onClose}
      onSubmit={async (v) => { const s = await studentService.save({ ...v, id: student?.id }, user); onSaved?.(student ? 'Student updated.' : 'Student added.', s) }} />
  )
}
