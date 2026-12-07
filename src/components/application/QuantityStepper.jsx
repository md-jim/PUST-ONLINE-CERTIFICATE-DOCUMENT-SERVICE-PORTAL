import { Minus, Plus } from 'lucide-react'
import { MAX_QUANTITY } from '../../constants/applicationConfig'
import { useI18n } from '../../i18n/I18nContext'

export default function QuantityStepper({ value, onChange, label }) {
  const { t } = useI18n()
  const btn = 'flex h-8 w-8 items-center justify-center border border-line bg-white hover:bg-brand-50 disabled:opacity-40'
  return (
    <div className="shrink-0 text-center" role="group" aria-label={t('Quantity for {0}', [label])}>
      <p className="mb-1 text-xs text-muted">{t('Quantity')}</p>
      <div className="flex items-center">
        <button type="button" className={btn} disabled={value <= 1} onClick={() => onChange(value - 1)} aria-label={t('Decrease quantity of {0}', [label])}><Minus className="h-3.5 w-3.5" aria-hidden="true" /></button>
        <output className="flex h-8 w-10 items-center justify-center border-y border-line text-sm" aria-live="polite">{value}</output>
        <button type="button" className={btn} disabled={value >= MAX_QUANTITY} onClick={() => onChange(value + 1)} aria-label={t('Increase quantity of {0}', [label])}><Plus className="h-3.5 w-3.5" aria-hidden="true" /></button>
      </div>
    </div>
  )
}
