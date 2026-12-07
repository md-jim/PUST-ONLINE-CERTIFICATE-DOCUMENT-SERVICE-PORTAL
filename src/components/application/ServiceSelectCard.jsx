import { useId, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import FeeText from './FeeText'
import QuantityStepper from './QuantityStepper'
import { COMMON_REQUIREMENTS } from '../../mockData/services'
import { feeService } from '../../services/feeService'
import { quantityAllowed } from '../../constants/applicationConfig'
import { cn } from '../../utils/cn'
import { useI18n } from '../../i18n/I18nContext'

export default function ServiceSelectCard({ service, selected, quantity, onToggle, onQuantity, limitReached }) {
  const { t, nameOf, altNameOf, isBn } = useI18n()
  const [open, setOpen] = useState(false)
  const id = useId()
  const fee = feeService.getFee(service.slug)
  const rows = [['Fee', null], ['Processing time', service.processingTime], ['Delivery', service.deliveryMethod], ['Eligibility', service.eligibility]]

  return (
    <article className={cn('border bg-white p-4', selected ? 'border-brand-700 ring-1 ring-brand-700' : 'border-line')}>
      <div className="flex items-start gap-3">
        <input id={`${id}-c`} type="checkbox" className="mt-1.5 h-4 w-4 accent-brand-700" checked={selected}
          disabled={limitReached && !selected} onChange={() => onToggle(service.slug)} />
        <div className="min-w-0 flex-1">
          <label htmlFor={`${id}-c`} className="block cursor-pointer font-medium text-brand-900">{nameOf(service)}</label>
          <p lang={isBn ? 'en' : 'bn'} className="text-sm text-brand-700">{altNameOf(service)}</p>
          <p className="mt-1 text-sm text-muted">{t(service.description)}</p>
          <p className="mt-1 text-sm">{t('Fee:')} <FeeText amount={fee.amount} currency={fee.currency} /></p>
        </div>
        {selected && quantityAllowed(service) && <QuantityStepper value={quantity} onChange={(q) => onQuantity(service.slug, q)} label={nameOf(service)} />}
      </div>
      <button type="button" aria-expanded={open} aria-controls={`${id}-d`} onClick={() => setOpen((v) => !v)}
        className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline">
        {t('Details & requirements')}<ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} aria-hidden="true" />
      </button>
      {open && (
        <div id={`${id}-d`} className="mt-3 grid gap-4 border-t border-line pt-3 text-sm md:grid-cols-2">
          <div>
            <h4 className="mb-1 font-medium">{t('Requirements')} <span className="font-normal text-muted">{t('(indicative)')}</span></h4>
            <ul className="list-disc space-y-0.5 pl-5 text-muted">
              {[...COMMON_REQUIREMENTS, ...service.requiredDocuments, 'Supporting documents as specified by the issuing office [to be confirmed]'].map((r) => <li key={r}>{r}</li>)}
            </ul>
          </div>
          <dl className="space-y-1">
            <h4 className="mb-1 font-medium">{t('Service details')}</h4>
            {rows.map(([k, v]) => (
              <div key={k} className="flex gap-2"><dt className="w-32 shrink-0 text-muted">{t(k)}</dt><dd>{k === 'Fee' ? <FeeText amount={fee.amount} currency={fee.currency} /> : (v ? t(v) : t('[To be confirmed]'))}</dd></div>
            ))}
            <div className="flex gap-2"><dt className="w-32 shrink-0 text-muted">{t('Multiple copies')}</dt><dd>{quantityAllowed(service) ? t('Quantity can be selected') : t('Single copy')}</dd></div>
          </dl>
        </div>
      )}
    </article>
  )
}
