export const PAYMENT_STATUS = { PENDING: 'pending', PAID: 'paid', FAILED: 'failed', REFUNDED: 'refunded' }
export const PAYMENT_META = {
  pending: { label: 'Pending', tone: 'warn' },
  paid: { label: 'Paid', tone: 'ok' },
  failed: { label: 'Failed', tone: 'danger' },
  refunded: { label: 'Refunded', tone: 'info' },
}
