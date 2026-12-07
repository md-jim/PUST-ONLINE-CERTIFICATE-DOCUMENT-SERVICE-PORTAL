import { apiFetch } from '../api/client'
import { liveFetch } from '../api/store'

export const auditService = {
  log() {
    // Audit logging is now recorded authoritatively on the Go backend.
  },
  list: () => liveFetch('audit:logs', () => apiFetch('/admin/audit-logs').then((r) => r.items ?? []), []),
}
