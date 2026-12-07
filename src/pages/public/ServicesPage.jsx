import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import PageIntro from '../../components/public/PageIntro'
import ServiceCard from '../../components/public/ServiceCard'
import { SERVICE_CATEGORIES } from '../../mockData/services'
import { getActiveServices } from '../../services/serviceCatalog'
import { useLiveData } from '../../hooks/useLiveData'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { cn } from '../../utils/cn'
import { useI18n } from '../../i18n/I18nContext'

export default function ServicesPage() {
  const { t, nameOf, altNameOf, isBn } = useI18n()
  useDocumentTitle('Available Services')
  const [params, setParams] = useSearchParams()
  const category = params.get('category') ?? 'all'
  const q = params.get('q') ?? ''
  const services = useLiveData(getActiveServices)

  const update = (key, value) => {
    const next = new URLSearchParams(params)
    value && value !== 'all' ? next.set(key, value) : next.delete(key)
    setParams(next, { replace: true })
  }

  const visible = useMemo(() => {
    const term = q.trim().toLowerCase()
    return services.filter((s) =>
      (category === 'all' || s.category === category) &&
      (!term || `${s.en} ${s.bn} ${s.description}`.toLowerCase().includes(term)))
  }, [category, q, services])

  const tabs = [{ id: 'all', label: t('All') }, ...SERVICE_CATEGORIES]

  return (
    <>
      <PageIntro title={t('Available Services')} titleBn="প্রদত্ত সেবাসমূহ" description={t('Select a document to see its requirements and apply online.')} />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label={t('Filter by category')}>
          {tabs.map((tab) => (
            <button key={tab.id} type="button" onClick={() => update('category', tab.id)} aria-pressed={category === tab.id}
              className={cn('rounded-md border px-3 py-1.5 text-sm', category === tab.id ? 'border-brand-700 bg-brand-700 text-white' : 'border-line hover:bg-brand-50')}>
              {t(tab.label)}
            </button>
          ))}
        </div>
        <div className="w-full sm:w-64">
          <label htmlFor="svc-search" className="sr-only">{t('Search services')}</label>
          <input id="svc-search" type="search" value={q} onChange={(e) => update('q', e.target.value)} placeholder={t('Search services')} className="field-input" />
        </div>
      </div>

      {SERVICE_CATEGORIES.filter((c) => category === 'all' || c.id === category).map((cat) => {
        const items = visible.filter((s) => s.category === cat.id)
        if (!items.length) return null
        return (
          <section key={cat.id} className="mb-10" aria-labelledby={`cat-${cat.id}`}>
            <h2 id={`cat-${cat.id}`} className="text-lg">{nameOf(cat)} <span lang={isBn ? 'en' : 'bn'} className="ml-2 text-sm font-normal text-brand-700">{altNameOf(cat)}</span></h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map((s) => <ServiceCard key={s.slug} service={s} />)}</div>
          </section>
        )
      })}
      {visible.length === 0 && <p className="text-muted">{t('No services match your search.')}</p>}
    </>
  )
}
