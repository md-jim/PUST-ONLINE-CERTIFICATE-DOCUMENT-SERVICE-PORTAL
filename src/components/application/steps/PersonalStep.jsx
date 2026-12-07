import { useFormContext } from 'react-hook-form'
import FormField from '../../ui/FormField'
import { useI18n } from '../../../i18n/I18nContext'

export default function PersonalStep({ locked }) {
  const { t } = useI18n()
  const { register, formState: { errors } } = useFormContext()
  const e = errors.personal ?? {}
  const f = (name, label, extra = {}) => (
    <FormField label={label} error={e[name]?.message} hint={locked[name] ? t('From your profile (read-only)') : undefined}
      inputProps={{ ...extra, readOnly: !!locked[name], className: `field-input ${locked[name] ? 'bg-surface' : ''}`, ...register(`personal.${name}`) }} />
  )
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {f('fullName', 'Full name', { autoComplete: 'name' })}
      {f('roll', 'Roll number')}
      {f('registration', 'Registration number')}
      <div className="hidden sm:block" aria-hidden="true" />
      {f('fatherName', "Father's name")}
      {f('motherName', "Mother's name")}
      {f('mobile', 'Mobile number', { type: 'tel', autoComplete: 'tel' })}
      {f('email', 'Email', { type: 'email', autoComplete: 'email' })}
    </div>
  )
}
