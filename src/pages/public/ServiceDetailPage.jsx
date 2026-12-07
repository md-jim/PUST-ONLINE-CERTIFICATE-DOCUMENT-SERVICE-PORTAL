import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import PageIntro from '../../components/public/PageIntro'
import Button from '../../components/ui/Button'
import ServiceCard from '../../components/public/ServiceCard'
import NotFoundPage from './NotFoundPage'
import { COMMON_REQUIREMENTS } from '../../mockData/services'
import { getActiveServices, getCategory, getServiceBySlug } from '../../services/serviceCatalog'
import { feeService } from '../../services/feeService'
import { useLiveData } from '../../hooks/useLiveData'
import { PATHS, applyPath } from '../../constants/routes'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useI18n } from '../../i18n/I18nContext'

const TBC = '[To be confirmed]'

export default function ServiceDetailPage() {
  const { t, nameOf, altNameOf } = useI18n()
  const { slug } = useParams()
  const service = useLiveData(() => getServiceBySlug(slug))
  const services = useLiveData(getActiveServices)
  useDocumentTitle(service ? nameOf(service) : 'Service')
  if (!service || !service.active) return <NotFoundPage />

  const cat = getCategory(service.category)
  const fee = feeService.getFee(service.slug)
  const rows = [
    ['Category', nameOf(cat)],
    ['Fee', fee.amount === null ? TBC : feeService.format(fee.amount, fee.currency)],
    ['Processing time', service.processingTime ?? TBC],
    ['Delivery method', service.deliveryMethod ?? TBC],
    ['Eligibility', service.eligibility ?? TBC],
  ]
  const related = services.filter((s) => s.category === service.category && s.slug !== service.slug).slice(0, 3)

  return (
    <>
      <Link to={PATHS.services} className="mb-4 inline-flex items-center gap-1 text-sm text-brand-700 hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('All services')}</Link>
      <PageIntro title={nameOf(service)} titleBn={altNameOf(service)} description={service.description}>
        <div className="mt-4"><Button to={applyPath(service.slug)} size="lg">{t('Apply Now')}</Button></div>
      </PageIntro>

      <div className="grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="req">
          <h2 id="req" className="mb-2 text-lg">{t('Requirements')}</h2>
          <p className="mb-3 text-xs text-muted">{t('Indicative list. The final requirements are to be confirmed by the issuing office.')}</p>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {[...COMMON_REQUIREMENTS, ...service.requiredDocuments, 'Supporting documents as specified by the issuing office [to be confirmed]'].map((r) => <li key={r}>{t(r)}</li>)}
          </ul>
        </section>
        <section aria-labelledby="det">
          <h2 id="det" className="mb-2 text-lg">{t('Service details')}</h2>
          <dl className="divide-y divide-line border border-line text-sm">
            {rows.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[9rem_1fr] gap-2 px-3 py-2"><dt className="font-medium">{t(k)}</dt><dd className="text-muted">{typeof v === 'string' ? t(v) : v}</dd></div>
            ))}
          </dl>
        </section>
      </div>

      <section className="mt-12" aria-labelledby="rel">
        <h2 id="rel" className="mb-3 text-lg">{t('Related services')}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{related.map((s) => <ServiceCard key={s.slug} service={s} />)}</div>
      </section>
    </>
  )
}
