import { useState } from 'react'
import Button from '../ui/Button'
import FileUploader from './FileUploader'
import { useI18n } from '../../i18n/I18nContext'

export default function ReplyForm({ onSend, label = 'Your reply', submitLabel = 'Send reply', hint, allowFiles = false }) {
  const { t } = useI18n()
  const [text, setText] = useState('')
  const [files, setFiles] = useState([])
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault(); setError(''); setOk(''); setBusy(true)
    try { await onSend(text, files); setText(''); setFiles([]); setOk(t('Sent.')) }
    catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }

  return (
    <form onSubmit={submit} noValidate className="mt-4 space-y-2">
      <label htmlFor="reply-text" className="field-label">{t(label)}</label>
      <textarea id="reply-text" rows={3} maxLength={1000} className="field-input" value={text} onChange={(e) => setText(e.target.value)} aria-invalid={!!error} />
      {hint && <p className="text-xs text-muted">{t(hint)}</p>}
      {allowFiles && (
        <details className="border border-line bg-white p-3" open={files.length > 0}>
          <summary className="cursor-pointer text-sm font-medium text-brand-700">{t('Attach corrected or additional documents (optional)')}</summary>
          <div className="mt-3"><FileUploader files={files} onChange={setFiles} /></div>
        </details>
      )}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {ok && <p role="status" className="text-sm text-ok">{ok}</p>}
      <Button type="submit" size="sm" disabled={busy}>{t(submitLabel)}</Button>
    </form>
  )
}
