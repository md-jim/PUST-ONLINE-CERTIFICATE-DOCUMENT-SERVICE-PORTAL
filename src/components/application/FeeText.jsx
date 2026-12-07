import { feeService } from '../../services/feeService'
import { useI18n } from '../../i18n/I18nContext'

export default function FeeText({ amount, currency }) {
  const { t } = useI18n()
  return amount === null || amount === undefined
    ? <span className="text-muted">{t(feeService.format(null))}</span>
    : <span className="font-medium">{t(feeService.format(amount, currency))}</span>
}
