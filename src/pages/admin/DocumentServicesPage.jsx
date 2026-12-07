import { useMemo, useState } from 'react'
import { z } from 'zod'
import { Pencil, Plus, Power, Trash2 } from 'lucide-react'
import PageHeader from '../../components/ui/PageHeader'
import Button from '../../components/ui/Button'
import Badge from '../../components/ui/Badge'
import DataTable from '../../components/ui/DataTable'
import FormModal from '../../components/ui/FormModal'
import ActionDialog from '../../components/ui/ActionDialog'
import FeeText from '../../components/application/FeeText'
import { useAuth } from '../../hooks/useAuth'
import { useLiveData } from '../../hooks/useLiveData'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { SERVICE_CATEGORIES, getCategory, getServices, serviceCatalog } from '../../services/serviceCatalog'
import { applicationService } from '../../services/applicationService'
import { useI18n } from '../../i18n/I18nContext'

const schema = z.object({
  en: z.string().trim().min(2, 'English name is required'),
  bn: z.string().trim().min(2, 'Bangla name is required'),
  category: z.string().min(1, 'Category is required'),
  description: z.string().trim().min(10, 'Add a short description (at least 10 characters)'),
  requiredDocuments: z.string(),
  fee: z.string().trim().refine((v) => v === '' || /^\d+(\.\d{1,2})?$/.test(v), 'Enter a valid amount, or leave blank until the fee is confirmed'),
  processingTime: z.string().trim(), deliveryMethod: z.string().trim(), eligibility: z.string().trim(),
  active: z.boolean(),
})
const fields = [
  { name: 'en', label: 'English name' }, { name: 'bn', label: 'Bangla name (বাংলা নাম)' },
  { name: 'category', label: 'Category', type: 'select', options: SERVICE_CATEGORIES.map((c) => ({ value: c.id, label: c.label })) },
  { name: 'description', label: 'Description', type: 'textarea' },
  { name: 'requiredDocuments', label: 'Required documents', type: 'textarea', hint: 'One item per line.', rows: 4 },
  { name: 'fee', label: 'Fee (BDT)', hint: 'Leave blank until the university confirms the official fee.' },
  { name: 'processingTime', label: 'Processing time', hint: 'e.g. leave blank until confirmed.' },
  { name: 'deliveryMethod', label: 'Delivery method' }, { name: 'eligibility', label: 'Eligibility', type: 'textarea' },
  { name: 'active', label: 'Active (available to students)', type: 'checkbox' },
]
const blank = { en: '', bn: '', category: 'academic', description: '', requiredDocuments: '', fee: '', processingTime: '', deliveryMethod: '', eligibility: '', active: true }

export default function DocumentServicesPage() {
  const { t, nameOf, altNameOf, isBn } = useI18n()
  useDocumentTitle('Document Services')
  const { user } = useAuth()
  const services = useLiveData(getServices)
  const [q, setQ] = useState(''); const [cat, setCat] = useState('')
  const [editing, setEditing] = useState(undefined) // undefined = closed, null = new, object = edit
  const [dialog, setDialog] = useState(null)
  const [flash, setFlash] = useState('')

  const rows = useMemo(() => services.filter((s) => (!cat || s.category === cat) && (!q.trim() || `${s.en} ${s.bn}`.toLowerCase().includes(q.trim().toLowerCase()))), [services, q, cat])
  const initial = useMemo(() => editing ? { ...editing, requiredDocuments: (editing.requiredDocuments ?? []).join('\n'), fee: editing.fee === null ? '' : String(editing.fee), processingTime: editing.processingTime ?? '', deliveryMethod: editing.deliveryMethod ?? '', eligibility: editing.eligibility ?? '' } : blank, [editing])

  const toggle = (s) => setDialog({ title: s.active ? t('Disable service') : t('Enable service'), description: s.active ? t('“{0}” will no longer be available to students. Existing applications are not affected.', [s.en]) : t('“{0}” will become available to students.', [s.en]), confirmLabel: s.active ? t('Disable') : t('Enable'), success: `${s.en} ${s.active ? 'disabled' : 'enabled'}.`, onSubmit: () => serviceCatalog.setActive(s.slug, !s.active, user) })
  const del = (s) => setDialog({ title: t('Delete service'), description: t('Delete “{0}” permanently? This cannot be undone.', [s.en]), tone: 'danger', confirmLabel: t('Delete'), success: t('{0} deleted.', [s.en]), onSubmit: () => serviceCatalog.remove(s.slug, user, applicationService.list()) })

  const columns = [
    { key: 'name', header: t('Service'), render: (s) => <>{nameOf(s)}<span lang={isBn ? 'en' : 'bn'} className="block text-xs text-brand-700">{altNameOf(s)}</span></> },
    { key: 'cat', header: t('Category'), render: (s) => nameOf(getCategory(s.category)) },
    { key: 'fee', header: t('Fee'), render: (s) => <FeeText amount={s.fee} currency="BDT" /> },
    { key: 'pt', header: t('Processing'), render: (s) => s.processingTime ?? <span className="text-muted">{t('[TBC]')}</span> },
    { key: 'st', header: t('Status'), render: (s) => <Badge tone={s.active ? 'ok' : 'neutral'}>{s.active ? t('Active') : t('Disabled')}</Badge> },
    { key: 'act', header: <span className="sr-only">{t('Actions')}</span>, render: (s) => (
      <div className="flex flex-wrap gap-1">
        <Button size="sm" variant="ghost" onClick={() => setEditing(s)} aria-label={t('Edit {0}', [nameOf(s)])}><Pencil className="h-4 w-4" aria-hidden="true" />{t('Edit')}</Button>
        <Button size="sm" variant="ghost" onClick={() => toggle(s)} aria-label={t(s.active ? 'Disable {0}' : 'Enable {0}', [nameOf(s)])}><Power className="h-4 w-4" aria-hidden="true" />{s.active ? t('Disable') : t('Enable')}</Button>
        <Button size="sm" variant="ghost" onClick={() => del(s)} aria-label={t('Delete {0}', [nameOf(s)])}><Trash2 className="h-4 w-4" aria-hidden="true" />{t('Delete')}</Button>
      </div>) },
  ]

  return (
    <section>
      <PageHeader title={t('Document Services')} description={t('Manage the services students can apply for. Changes appear on the public website and in the application wizard.')} actions={<Button onClick={() => setEditing(null)}><Plus className="h-4 w-4" aria-hidden="true" />{t('Add service')}</Button>} />
      {flash && <p role="status" className="mb-4 border-l-4 border-ok bg-green-50 px-4 py-2 text-sm text-ok">{flash}</p>}
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="w-full sm:w-64"><label htmlFor="s-q" className="sr-only">{t('Search services')}</label><input id="s-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Search services')} className="field-input" /></div>
        <div><label htmlFor="s-cat" className="sr-only">{t('Category')}</label><select id="s-cat" value={cat} onChange={(e) => setCat(e.target.value)} className="field-input"><option value="">{t('All categories')}</option>{SERVICE_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{nameOf(c)}</option>)}</select></div>
      </div>
      <DataTable caption="Document services" rowKey="slug" columns={columns} rows={rows} empty="No services found" />
      <FormModal open={editing !== undefined} title={editing ? t('Edit {0}', [editing.en]) : t('Add service')} schema={schema} fields={fields} initial={initial} wide
        onClose={() => setEditing(undefined)} submitLabel={editing ? t('Save changes') : t('Add service')}
        onSubmit={async (v) => { await serviceCatalog.save({ ...v, slug: editing?.slug }, user); setFlash(editing ? t('Service updated.') : t('Service added.')) }} />
      <ActionDialog config={dialog} onClose={() => setDialog(null)} onDone={(m) => m && setFlash(m)} />
    </section>
  )
}
