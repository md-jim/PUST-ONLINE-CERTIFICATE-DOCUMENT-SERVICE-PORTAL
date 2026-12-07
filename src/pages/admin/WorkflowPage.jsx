import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react'
import PageHeader from '../../components/ui/PageHeader'
import Button from '../../components/ui/Button'
import ActionDialog from '../../components/ui/ActionDialog'
import { useAuth } from '../../hooks/useAuth'
import { useLiveData } from '../../hooks/useLiveData'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { getServices, getCategory } from '../../services/serviceCatalog'
import { workflowService } from '../../services/workflowService'
import { orgService } from '../../services/orgService'
import { STAGE_CATALOG, stageMeta } from '../../constants/workflow'
import { useI18n } from '../../i18n/I18nContext'
import { tr } from '../../i18n/translate'

const HANDLER = { student: 'Student', department: "Student's department", office: 'Office', authority: 'Final authority' }

export default function WorkflowPage() {
  const { t, nameOf, isBn } = useI18n()
  useDocumentTitle('Workflow Management')
  const { user } = useAuth()
  const services = useLiveData(getServices)
  const [slug, setSlug] = useState(() => getServices()[0]?.slug ?? '')
  const saved = useLiveData(() => (slug ? workflowService.get(slug) : []))
  const [stages, setStages] = useState(saved)
  const [dialog, setDialog] = useState(null)
  const [flash, setFlash] = useState('')
  const [error, setError] = useState('')
  const [adding, setAdding] = useState('')
  useEffect(() => { if (!slug && services.length) setSlug(services[0].slug) }, [services, slug])
  const savedKey = JSON.stringify(saved)
  useEffect(() => { setStages(saved.map((s) => ({ ...s }))); setFlash(''); setError('') }, [slug, savedKey])

  const offices = useLiveData(orgService.getOffices)
  const unused = STAGE_CATALOG.filter((c) => !stages.some((s) => s.id === c.id))
  const dirty = JSON.stringify(stages) !== JSON.stringify(saved)
  const move = (i, d) => setStages((l) => { const n = [...l]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n })
  const svc = services.find((s) => s.slug === slug)

  const save = () => { setError(''); setFlash(''); setDialog({ title: t('Save workflow'), description: t('New applications for this service will follow this workflow. Applications already in progress keep their current workflow.'), confirmLabel: t('Save workflow'), success: t('Workflow saved.'), onSubmit: () => workflowService.save(slug, stages, user) }) }

  return (
    <section>
      <PageHeader title={t('Workflow Management')} description={t('Choose which stages each document type goes through. Not every service needs every stage.')} />
      <div className="mb-6 max-w-md">
        <label htmlFor="wf-svc" className="field-label">{t('Document service')}</label>
        <select id="wf-svc" value={slug} onChange={(e) => setSlug(e.target.value)} className="field-input">
          {services.map((s) => <option key={s.slug} value={s.slug}>{nameOf(s)} — {nameOf(getCategory(s.category))}</option>)}
        </select>
      </div>
      {flash && <p role="status" className="mb-4 border-l-4 border-ok bg-green-50 px-4 py-2 text-sm text-ok">{flash}</p>}
      {error && <p role="alert" className="mb-4 border-l-4 border-danger bg-red-50 px-4 py-2 text-sm text-danger">{error}</p>}

      <p className="mb-3 text-sm text-muted" aria-live="polite">{t('Preview:')} {stages.map((s) => t(stageMeta(s.id).label)).join(' → ')}</p>
      <ol className="space-y-2">
        {stages.map((s, i) => {
          const meta = stageMeta(s.id)
          return (
            <li key={s.id} className="flex flex-wrap items-center gap-3 border border-line bg-white px-3 py-2 text-sm">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-700 text-xs font-semibold text-white" aria-hidden="true">{i + 1}</span>
              <div className="min-w-0 flex-1"><p className="font-medium">{t(meta.label)} {!isBn && <span lang="bn" className="text-xs font-normal text-brand-700">{meta.labelBn}</span>}</p><p className="text-xs text-muted">{t('Handled by:')} {t(HANDLER[meta.handler])}</p></div>
              {meta.handler === 'office' && (
                <div><label htmlFor={`off-${s.id}`} className="sr-only">{t('Office for')} {t(meta.label)}</label>
                  <select id={`off-${s.id}`} value={s.officeId ?? ''} className="field-input !w-full sm:!w-auto" onChange={(e) => setStages((l) => l.map((x) => (x.id === s.id ? { ...x, officeId: e.target.value || null } : x)))}>
                    <option value="">{t('Office by service routing')}</option>{offices.map((o) => <option key={o.id} value={o.id}>{tr(o.name)}</option>)}
                  </select></div>
              )}
              {i > 0 && (
                <div className="flex gap-1">
                  <Button size="sm" variant="ghost" disabled={i <= 1} onClick={() => move(i, -1)} aria-label={t('Move {0} up', [t(meta.label)])}><ArrowUp className="h-4 w-4" aria-hidden="true" /></Button>
                  <Button size="sm" variant="ghost" disabled={i >= stages.length - 1} onClick={() => move(i, 1)} aria-label={t('Move {0} down', [t(meta.label)])}><ArrowDown className="h-4 w-4" aria-hidden="true" /></Button>
                  <Button size="sm" variant="ghost" onClick={() => setStages((l) => l.filter((x) => x.id !== s.id))} aria-label={t('Remove {0}', [t(meta.label)])}><X className="h-4 w-4" aria-hidden="true" /></Button>
                </div>
              )}
            </li>
          )
        })}
      </ol>

      {unused.length > 0 && (
        <div className="mt-4 flex flex-wrap items-end gap-2">
          <div><label htmlFor="wf-add" className="field-label">{t('Add a stage')}</label>
            <select id="wf-add" value={adding} onChange={(e) => setAdding(e.target.value)} className="field-input"><option value="">{t('Select stage…')}</option>{unused.map((c) => <option key={c.id} value={c.id}>{t(c.label)}</option>)}</select></div>
          <Button variant="outline" disabled={!adding} onClick={() => { setStages((l) => [...l, { id: adding, officeId: null }]); setAdding('') }}><Plus className="h-4 w-4" aria-hidden="true" />{t('Add stage')}</Button>
        </div>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <Button onClick={save} disabled={!dirty}>{t('Save workflow')}</Button>
        <Button variant="outline" onClick={() => setStages(workflowService.defaultFor(slug).map((s) => ({ ...s })))}>{t('Reset to category default')}</Button>
        {dirty && <span className="self-center text-xs text-warn">{t('Unsaved changes for')} {nameOf(svc)}</span>}
      </div>
      <ActionDialog config={dialog} onClose={() => setDialog(null)} onDone={(m) => m && setFlash(m)} />
    </section>
  )
}
