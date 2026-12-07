import { useEffect, useId, useState } from 'react'
import { Loader2 } from 'lucide-react'
import Modal from './Modal'
import Button from './Button'
import { useI18n } from '../../i18n/I18nContext'

/**
 * Confirmation / small-form dialog. config = { title, description, confirmLabel, tone, success,
 * fields: [{ name, label, type: textarea|select|text, options, required, defaultValue, placeholder }],
 * onSubmit(values) } — onSubmit may throw to show an error inside the dialog.
 */
export default function ActionDialog({ config, onClose, onDone }) {
  const { t } = useI18n()
  const base = useId()
  const [values, setValues] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (config) { setValues(Object.fromEntries((config.fields ?? []).map((f) => [f.name, f.defaultValue ?? ''])) ); setError('') }
  }, [config])
  if (!config) return null

  const submit = async (e) => {
    e.preventDefault(); setError('')
    for (const f of config.fields ?? []) if (f.required && !String(values[f.name] ?? '').trim()) return setError(t('{0} is required.', [f.label]))
    setBusy(true)
    try { await config.onSubmit(values); onDone?.(config.success); onClose() }
    catch (err) { setError(err.message || t('Something went wrong.')) }
    finally { setBusy(false) }
  }

  return (
    <Modal open title={config.title} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        {config.description && <p className="text-sm text-muted">{config.description}</p>}
        {(config.fields ?? []).map((f) => {
          const id = `${base}-${f.name}`
          const common = { id, value: values[f.name] ?? '', onChange: (e) => setValues((v) => ({ ...v, [f.name]: e.target.value })), className: 'field-input', placeholder: f.placeholder }
          return (
            <div key={f.name}>
              <label htmlFor={id} className="field-label">{f.label}{f.required ? ' *' : ''}</label>
              {f.type === 'textarea' ? <textarea rows={4} maxLength={1000} {...common} />
                : f.type === 'select' ? <select {...common}>{f.options.map((o) => <option key={o.value} value={o.value}>{typeof o.label === 'string' ? t(o.label) : o.label}</option>)}</select>
                : <input type="text" {...common} />}
            </div>
          )
        })}
        {error && <p role="alert" className="border-l-4 border-danger bg-red-50 px-3 py-2 text-sm text-danger">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button>
          <Button type="submit" variant={config.tone === 'danger' ? 'danger' : 'primary'} disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}{config.confirmLabel ?? t('Confirm')}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
