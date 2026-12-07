import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import Modal from './Modal'
import Button from './Button'
import FormField from './FormField'
import { useI18n } from '../../i18n/I18nContext'

/**
 * Generic create/edit modal driven by a field list + Zod schema.
 * fields: [{ name, label, type: text|email|password|number|date|textarea|select|checkbox, options, hint, rows, showIf(values) }]
 * onSubmit(values) may throw → error shown above the buttons.
 */
export default function FormModal({ open, title, schema, fields, initial, onSubmit, onClose, submitLabel = 'Save', wide }) {
  const { t } = useI18n()
  const [error, setError] = useState('')
  const form = useForm({ resolver: zodResolver(schema), defaultValues: initial })
  const { register, handleSubmit, reset, watch, formState: { errors, isSubmitting } } = form
  useEffect(() => { if (open) { reset(initial); setError('') } }, [open, initial, reset])
  const values = watch()

  const submit = async (v) => {
    setError('')
    try { await onSubmit(v); onClose() } catch (e) { setError(e.message || t('Could not save.')) }
  }

  return (
    <Modal open={open} title={title} onClose={onClose} wide={wide}>
      <form onSubmit={handleSubmit(submit)} noValidate className="space-y-4">
        {fields.filter((f) => !f.showIf || f.showIf(values)).map((f) => {
          const err = errors[f.name]?.message
          if (f.type === 'checkbox') return (
            <label key={f.name} className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand-700" {...register(f.name)} />{f.label}</label>
          )
          if (f.type === 'select') return (
            <FormField key={f.name} label={f.label} error={err} hint={f.hint} as="select" inputProps={register(f.name)}>
              {f.options.map((o) => <option key={o.value} value={o.value}>{typeof o.label === 'string' ? t(o.label) : o.label}</option>)}
            </FormField>
          )
          return <FormField key={f.name} label={f.label} error={err} hint={f.hint} as={f.type === 'textarea' ? 'textarea' : 'input'}
            inputProps={{ type: f.type === 'textarea' ? undefined : f.type ?? 'text', rows: f.rows ?? 3, autoComplete: 'off', ...register(f.name) }} />
        })}
        {error && <p role="alert" className="border-l-4 border-danger bg-red-50 px-3 py-2 text-sm text-danger">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button>
          <Button type="submit" disabled={isSubmitting}>{submitLabel}</Button>
        </div>
      </form>
    </Modal>
  )
}
