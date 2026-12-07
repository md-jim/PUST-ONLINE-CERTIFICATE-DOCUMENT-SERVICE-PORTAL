import { Building2, Clock, Mail, MapPin, Phone } from 'lucide-react'
import { settingsService } from '../../services/settingsService'
import { useLiveData } from '../../hooks/useLiveData'
import { useI18n } from '../../i18n/I18nContext'

export default function ContactInfo() {
  const { t } = useI18n()
  const c = useLiveData(() => settingsService.get().contact)
  const rows = [
    [Building2, 'Office', c.officeName],
    [MapPin, 'Address', c.address],
    [Phone, 'Phone', c.phone],
    [Mail, 'Email', c.email],
    [Clock, 'Office hours', c.hours],
  ]
  return (
    <div>
      <dl className="space-y-3 text-sm">
        {rows.map(([Icon, label, value]) => (
          <div key={label} className="flex gap-3">
            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
            <div><dt className="font-medium">{t(label)}</dt><dd className="text-muted">{typeof value === 'string' ? t(value) : value}</dd></div>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-xs text-muted">{t('Bracketed details are placeholders until verified by the university.')}</p>
    </div>
  )
}
