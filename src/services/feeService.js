import { CURRENCY } from '../constants/applicationConfig'
import { getServiceBySlug, serviceCatalog } from './serviceCatalog'

/** Fees live on each service record (editable in Document Services). `null` = not confirmed — never guessed. */
export const feeService = {
  getFee(slug) {
    const a = getServiceBySlug(slug)?.fee
    return { amount: typeof a === 'number' ? a : null, currency: CURRENCY }
  },
  setFee: (slug, amount) => serviceCatalog.setFee(slug, amount),
  /** A stored snapshot wins over the live fee. */
  unitFee: (item) => (item.unitFee !== undefined ? item.unitFee : feeService.getFee(item.serviceSlug).amount),
  total(items) {
    let sum = 0
    for (const it of items) {
      const f = feeService.unitFee(it)
      if (f === null) return { known: false, amount: null, currency: CURRENCY }
      sum += f * it.quantity
    }
    return { known: items.length > 0, amount: sum, currency: CURRENCY }
  },
  format: (amount, currency = CURRENCY) => (amount === null || amount === undefined ? '[Fee to be confirmed]' : `${currency} ${amount.toLocaleString('en-US')}`),
}
