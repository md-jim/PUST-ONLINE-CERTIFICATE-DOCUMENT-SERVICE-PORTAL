import { useFormContext } from 'react-hook-form'
import ServiceSelectCard from '../ServiceSelectCard'
import FeeText from '../FeeText'
import { useLiveData } from '../../../hooks/useLiveData'
import { SERVICE_CATEGORIES } from '../../../mockData/services'
import { getActiveServices } from '../../../services/serviceCatalog'
import { feeService } from '../../../services/feeService'
import { MAX_SERVICES } from '../../../constants/applicationConfig'
import { useI18n } from '../../../i18n/I18nContext'

export default function DocumentsStep() {
  const { t, n, nameOf, altNameOf, isBn } = useI18n()
  const { watch, setValue, formState: { errors } } = useFormContext()
  const services = useLiveData(getActiveServices)
  const items = watch('items') ?? []
  const err = errors.items?.message ?? errors.items?.root?.message ?? (Array.isArray(errors.items) ? errors.items.find(Boolean)?.message : undefined)
  const limitReached = items.length >= MAX_SERVICES
  const total = feeService.total(items)

  const commit = (next) => setValue('items', next, { shouldDirty: true, shouldValidate: !!errors.items })
  const toggle = (slug) => commit(items.some((i) => i.serviceSlug === slug) ? items.filter((i) => i.serviceSlug !== slug) : [...items, { serviceSlug: slug, quantity: 1 }])
  const setQty = (slug, quantity) => commit(items.map((i) => (i.serviceSlug === slug ? { ...i, quantity } : i)))

  return (
    <div>
      <p className="mb-4 text-sm text-muted">{t('Select one or more documents (up to {0}). Where available, choose how many copies you need.', [n(MAX_SERVICES)])}</p>
      {err && <p role="alert" className="mb-4 border-l-4 border-danger bg-red-50 px-3 py-2 text-sm text-danger">{err}</p>}
      {SERVICE_CATEGORIES.map((cat) => (
        <fieldset key={cat.id} className="mb-6">
          <legend className="mb-2 text-base font-semibold text-brand-900">{nameOf(cat)} <span lang={isBn ? 'en' : 'bn'} className="ml-1 text-sm font-normal text-brand-700">{altNameOf(cat)}</span></legend>
          <div className="grid gap-3 lg:grid-cols-2">
            {services.filter((s) => s.category === cat.id).map((s) => {
              const it = items.find((i) => i.serviceSlug === s.slug)
              return <ServiceSelectCard key={s.slug} service={s} selected={!!it} quantity={it?.quantity ?? 1} onToggle={toggle} onQuantity={setQty} limitReached={limitReached} />
            })}
          </div>
        </fieldset>
      ))}
      <div className="sticky bottom-0 border border-brand-200 bg-brand-50 px-4 py-3 text-sm" role="status" aria-live="polite">
        {t('{0} of {1} selected · Estimated total:', [n(items.length), n(MAX_SERVICES)])} <FeeText amount={total.known ? total.amount : null} currency={total.currency} />
      </div>
    </div>
  )
}
