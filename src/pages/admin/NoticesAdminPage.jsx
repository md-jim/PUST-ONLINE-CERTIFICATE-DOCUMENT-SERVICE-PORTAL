import { useState } from 'react'
import { z } from 'zod'
import { Eye, EyeOff, Paperclip, Pencil, Plus, Trash2 } from 'lucide-react'
import PageHeader from '../../components/ui/PageHeader'
import Button from '../../components/ui/Button'
import Badge from '../../components/ui/Badge'
import DataTable from '../../components/ui/DataTable'
import FormModal from '../../components/ui/FormModal'
import ActionDialog from '../../components/ui/ActionDialog'
import { useAuth } from '../../hooks/useAuth'
import { useLiveData } from '../../hooks/useLiveData'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { noticeService, noticeStatus } from '../../services/noticeService'
import { NOTICE_CATEGORIES } from '../../mockData/notices'
import { formatDate } from '../../utils/format'
import { useI18n } from '../../i18n/I18nContext'

const schema = z.object({
  title: z.string().trim().min(5, 'Title must be at least 5 characters'),
  category: z.string().min(1),
  summary: z.string().trim().min(10, 'Summary must be at least 10 characters'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a publication date'),
  attachmentName: z.string().trim(),
  published: z.boolean(),
})
const fields = [
  { name: 'title', label: 'Title' },
  { name: 'category', label: 'Category', type: 'select', options: NOTICE_CATEGORIES.map((c) => ({ value: c, label: c })) },
  { name: 'summary', label: 'Summary', type: 'textarea', rows: 4 },
  { name: 'date', label: 'Publication date', type: 'date', hint: 'A future date schedules the notice.' },
  { name: 'attachmentName', label: 'Attachment file name (placeholder, optional)' },
  { name: 'published', label: 'Published', type: 'checkbox' },
]
const TONE = { Published: 'ok', Scheduled: 'info', Draft: 'neutral' }

export default function NoticesAdminPage() {
  const { t } = useI18n()
  useDocumentTitle('Notice Management')
  const { user } = useAuth()
  const notices = useLiveData(noticeService.listAll)
  const [editing, setEditing] = useState(undefined)
  const [dialog, setDialog] = useState(null)
  const [flash, setFlash] = useState('')
  const initial = editing ? { ...editing, attachmentName: editing.attachment?.name ?? '' } : { title: '', category: NOTICE_CATEGORIES[0], summary: '', date: new Date().toISOString().slice(0, 10), attachmentName: '', published: true }

  const togglePub = (n) => setDialog({ title: n.published ? t('Unpublish notice') : t('Publish notice'), description: n.published ? t('The notice will be hidden from the public Notices page.') : t('The notice will appear on the public Notices page (on its publication date).'), confirmLabel: n.published ? t('Unpublish') : t('Publish'), success: n.published ? t('Notice unpublished.') : t('Notice published.'), onSubmit: () => noticeService.setPublished(n.id, !n.published, user) })
  const del = (n) => setDialog({ title: t('Delete notice'), description: t('Delete “{0}” permanently?', [n.title]), tone: 'danger', confirmLabel: t('Delete'), success: t('Notice deleted.'), onSubmit: () => noticeService.remove(n.id, user) })

  const columns = [
    { key: 'title', header: t('Notice'), render: (n) => <>{t(n.title)}{n.attachment && <span className="ml-2 inline-flex items-center gap-1 text-xs text-muted"><Paperclip className="h-3 w-3" aria-hidden="true" />{n.attachment.name}</span>}</> },
    { key: 'cat', header: t('Category'), render: (n) => t(n.category) },
    { key: 'date', header: t('Publication date'), render: (n) => formatDate(n.date), className: 'whitespace-nowrap' },
    { key: 'st', header: t('Status'), render: (n) => <Badge tone={TONE[noticeStatus(n)]}>{noticeStatus(n)}</Badge> },
    { key: 'act', header: <span className="sr-only">{t('Actions')}</span>, render: (n) => (
      <div className="flex flex-wrap gap-1">
        <Button size="sm" variant="ghost" onClick={() => setEditing(n)} aria-label={t('Edit {0}', [t(n.title)])}><Pencil className="h-4 w-4" aria-hidden="true" />{t('Edit')}</Button>
        <Button size="sm" variant="ghost" onClick={() => togglePub(n)} aria-label={t(n.published ? 'Unpublish {0}' : 'Publish {0}', [t(n.title)])}>{n.published ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}{n.published ? t('Unpublish') : t('Publish')}</Button>
        <Button size="sm" variant="ghost" onClick={() => del(n)} aria-label={t('Delete {0}', [t(n.title)])}><Trash2 className="h-4 w-4" aria-hidden="true" />{t('Delete')}</Button>
      </div>) },
  ]
  return (
    <section>
      <PageHeader title={t('Notice Management')} description={t('Notices published here appear on the public Notices page and the home page.')} actions={<Button onClick={() => setEditing(null)}><Plus className="h-4 w-4" aria-hidden="true" />{t('Create notice')}</Button>} />
      {flash && <p role="status" className="mb-4 border-l-4 border-ok bg-green-50 px-4 py-2 text-sm text-ok">{flash}</p>}
      <DataTable caption="Notices" columns={columns} rows={notices} empty="No notices yet" emptyText={t('Create the first notice.')} />
      <FormModal open={editing !== undefined} title={editing ? t('Edit notice') : t('Create notice')} schema={schema} fields={fields} initial={initial} wide
        onClose={() => setEditing(undefined)} submitLabel={editing ? t('Save changes') : t('Create notice')}
        onSubmit={(v) => { noticeService.save({ ...v, id: editing?.id }, user); setFlash(editing ? t('Notice updated.') : t('Notice created.')) }} />
      <ActionDialog config={dialog} onClose={() => setDialog(null)} onDone={(m) => m && setFlash(m)} />
    </section>
  )
}
