import Badge from '../ui/Badge'
import { PAYMENT_META } from '../../constants/payment'

export default function PaymentBadge({ status }) {
  const m = PAYMENT_META[status] ?? { label: status ?? '—', tone: 'neutral' }
  return <Badge tone={m.tone}>{m.label}</Badge> // Badge translates string children
}
