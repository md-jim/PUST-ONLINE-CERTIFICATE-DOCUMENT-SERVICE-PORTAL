import { useFormContext } from 'react-hook-form'
import ApplicationSummary from '../ApplicationSummary'
import { WIZARD_STEPS } from '../../../constants/applicationConfig'
import { useI18n } from '../../../i18n/I18nContext'

export default function ReviewStep({ onEdit, issues }) {
  const { t } = useI18n()
  const { register, watch, formState: { errors } } = useFormContext()
  const v = watch()
  return (
    <div className="space-y-6">
      {issues.length > 0 && (
        <div role="alert" className="border border-red-200 bg-red-50 p-4 text-sm text-danger">
          <p className="font-medium">{t('Please fix the following before submitting:')}</p>
          <ul className="mt-1 space-y-1">
            {issues.map((i, k) => (
              <li key={k}>{WIZARD_STEPS[i.step].title}: {i.message}{' '}
                <button type="button" onClick={() => onEdit(i.step)} className="font-medium underline">{t('Fix')}</button></li>
            ))}
          </ul>
        </div>
      )}
      <ApplicationSummary personal={v.personal} academic={v.academic} items={v.items ?? []} files={v.files ?? []} onEdit={onEdit} />
      <div className="border border-line bg-white p-4">
        <label className="flex cursor-pointer items-start gap-3 text-sm">
          <input type="checkbox" className="mt-1 h-4 w-4 accent-brand-700" aria-invalid={!!errors.declaration} {...register('declaration')} />
          <span>{t('I declare that the information and documents I have provided are true and correct to the best of my knowledge.')}</span>
        </label>
        {errors.declaration && <p role="alert" className="mt-2 text-sm text-danger">{errors.declaration.message}</p>}
      </div>
    </div>
  )
}
