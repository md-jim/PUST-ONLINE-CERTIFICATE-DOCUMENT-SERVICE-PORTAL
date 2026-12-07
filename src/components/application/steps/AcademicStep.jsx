import { useFormContext } from 'react-hook-form'
import FormField from '../../ui/FormField'
import { useLiveData } from '../../../hooks/useLiveData'
import { orgService } from '../../../services/orgService'
import { departmentName, facultyName } from '../../../utils/lookups'
import { useI18n } from '../../../i18n/I18nContext'
import { tr } from '../../../i18n/translate'

export default function AcademicStep({ locked }) {
  const { t } = useI18n()
  const { register, watch, formState: { errors } } = useFormContext()
  const e = errors.academic ?? {}
  const faculties = useLiveData(orgService.getFaculties)
  const departments = useLiveData(orgService.getDepartments)
  const facultyId = watch('academic.facultyId')
  const deptId = watch('academic.departmentId')
  const text = (name, label, extra = {}) => (
    <FormField label={label} error={e[name]?.message} hint={locked[name] ? t('From your profile (read-only)') : extra.hint}
      inputProps={{ ...extra, hint: undefined, readOnly: !!locked[name], className: `field-input ${locked[name] ? 'bg-surface' : ''}`, ...register(`academic.${name}`) }} />
  )
  const selectField = (name, label, options, display, locked_) => locked_
    ? <FormField label={label} hint={t('From your profile (read-only)')} inputProps={{ readOnly: true, value: display, onChange: () => {}, className: 'field-input bg-surface' }} />
    : (
      <div>
        <label htmlFor={`ac-${name}`} className="field-label">{label}</label>
        <select id={`ac-${name}`} className="field-input" aria-invalid={!!e[name]} {...register(`academic.${name}`)}>
          <option value="">{t('Select…')}</option>
          {options.map((o) => <option key={o.id} value={o.id}>{tr(o.name)}</option>)}
        </select>
        {e[name] && <p role="alert" className="mt-1 text-xs text-danger">{e[name].message}</p>}
      </div>
    )
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {selectField('facultyId', 'Faculty', faculties, facultyName(facultyId), locked.facultyId)}
      {selectField('departmentId', 'Department', departments.filter((d) => !facultyId || d.facultyId === facultyId), departmentName(deptId), locked.departmentId)}
      {text('degree', 'Degree')}
      {text('session', 'Session')}
      {text('examYear', 'Examination year', { inputMode: 'numeric', maxLength: 4, placeholder: t('YYYY') })}
      {text('passingYear', 'Passing year', { inputMode: 'numeric', maxLength: 4, placeholder: t('YYYY') })}
    </div>
  )
}
