import { useRef, useState } from 'react'
import { FileText, Image as ImageIcon, Loader2, Trash2, UploadCloud, X } from 'lucide-react'
import Button from '../ui/Button'
import { ACCEPT_ATTR, FILE_RULES, SUPPORTING_KINDS } from '../../constants/applicationConfig'
import { allowedLabels, validateSelection } from '../../utils/fileValidation'
import { fileService } from '../../services/fileService'
import { formatFileSize } from '../../utils/format'
import { cn } from '../../utils/cn'
import { useI18n } from '../../i18n/I18nContext'

/** Controlled: `files` is an array of uploaded file metadata records; `onChange(nextFiles)`. */
export default function FileUploader({ files, onChange, error }) {
  const { t, n } = useI18n()
  const inputRef = useRef(null)
  const [rejected, setRejected] = useState([])
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)

  const add = async (list) => {
    const rawFiles = Array.from(list ?? [])
    const { accepted, rejected: bad } = validateSelection(rawFiles, files)
    const nextRejected = [...bad]
    if (accepted.length) {
      setUploading(true)
      const uploaded = []
      for (const meta of accepted) {
        const raw = rawFiles.find((rf) => rf.name === meta.name && rf.size === meta.size)
        if (!raw) continue
        try {
          const saved = await fileService.upload(raw, meta.kind ?? '')
          uploaded.push(saved)
        } catch (err) {
          nextRejected.push({ name: meta.name, reason: err.message || t('Could not upload file.') })
        }
      }
      setUploading(false)
      if (uploaded.length) onChange([...files, ...uploaded])
    }
    setRejected(nextRejected)
    if (inputRef.current) inputRef.current.value = ''
  }

  const remove = (id) => onChange(files.filter((f) => f.id !== id))
  const setKind = (id, kind) => onChange(files.map((f) => (f.id === id ? { ...f, kind } : f)))

  return (
    <div>
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); add(e.dataTransfer.files) }}
        className={cn('flex flex-col items-center gap-2 border-2 border-dashed px-4 py-8 text-center', dragging ? 'border-brand-700 bg-brand-50' : 'border-brand-200 bg-surface')}>
        {uploading ? <Loader2 className="h-8 w-8 animate-spin text-brand-500" aria-hidden="true" /> : <UploadCloud className="h-8 w-8 text-brand-500" aria-hidden="true" />}
        <p className="text-sm">{uploading ? t('Uploading files…') : t('Drag files here, or')}</p>
        <input ref={inputRef} id="file-input" type="file" multiple accept={ACCEPT_ATTR} className="hidden" onChange={(e) => add(e.target.files)} aria-label={t('Choose supporting files')} />
        <Button variant="outline" disabled={uploading} onClick={() => inputRef.current?.click()}>{t('Choose files')}</Button>
        <p className="text-xs text-muted">{t('Accepted: {0} · max {1} per file · up to {2} files (demo limits, to be confirmed)', [allowedLabels(), formatFileSize(FILE_RULES.maxSizeBytes), n(FILE_RULES.maxFiles)])}</p>
      </div>

      {rejected.length > 0 && (
        <div role="alert" className="mt-3 border border-red-200 bg-red-50 p-3 text-sm text-danger">
          <div className="flex items-start justify-between gap-2">
            <p className="font-medium">{rejected.length === 1 ? t('1 file was not added') : t('{0} files were not added', [rejected.length])}</p>
            <button type="button" onClick={() => setRejected([])} aria-label={t('Dismiss file errors')}><X className="h-4 w-4" aria-hidden="true" /></button>
          </div>
          <ul className="mt-1 list-disc pl-5">{rejected.map((r, i) => <li key={i}>{r.reason}</li>)}</ul>
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}

      <h3 className="mb-2 mt-6 text-base">{t('Selected files ({0})', [n(files.length)])}</h3>
      {files.length === 0 ? <p className="text-sm text-muted">{t('No files selected yet.')}</p> : (
        <ul className="divide-y divide-line border border-line bg-white">
          {files.map((f) => {
            const Icon = f.type.startsWith('image/') ? ImageIcon : FileText
            return (
              <li key={f.id} className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm">
                <Icon className="h-5 w-5 shrink-0 text-brand-500" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium" title={f.name}>{f.name}</p>
                  <p className="text-xs text-muted">{formatFileSize(f.size)}</p>
                </div>
                <select aria-label={t('Document type for {0}', [f.name])} value={f.kind ?? ''} onChange={(e) => setKind(f.id, e.target.value)} className="field-input !w-auto">
                  {SUPPORTING_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
                </select>
                <button type="button" onClick={() => remove(f.id)} aria-label={t('Remove {0}', [f.name])} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-danger hover:bg-red-50">
                  <Trash2 className="h-4 w-4" aria-hidden="true" />{t('Remove')}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
