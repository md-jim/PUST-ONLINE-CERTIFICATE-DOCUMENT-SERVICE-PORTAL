import { apiFetch } from '../api/client'
import { liveFetch } from '../api/store'
import { tr, getLanguage } from '../i18n/translate'

export const visibleHistory = (app) => (app.history ?? []).filter((h) => (h.type ?? 'status') === 'status' && !h.internal)
export const studentHistory = (app) => (app.history ?? []).filter((h) => !h.internal && ['status', 'progress'].includes(h.type ?? 'status'))

export const applicationService = {
  list: () => liveFetch('apps:scoped', () => apiFetch('/admin/applications').then((r) => r.items ?? []), []),
  listScoped: (user) => liveFetch(`apps:scoped:${user?.id ?? 'anon'}`, () => apiFetch('/admin/applications').then((r) => r.items ?? []), []),
  listByStudent: (studentId) => liveFetch(`apps:student:${studentId}`, () => apiFetch('/me/applications').then((r) => r.items ?? []), []),
  getOwned: (studentId, id) => liveFetch(`app:owned:${studentId}:${id}`, () => apiFetch(`/me/applications/${encodeURIComponent(id)}`), undefined),
  getById: (id) => liveFetch(`app:admin:${id}`, () => apiFetch(`/admin/applications/${encodeURIComponent(id)}`), undefined),

  serviceName(app) {
    const names = (app.items ?? []).map((i) => (i.quantity > 1 ? `${i.serviceName} ×${i.quantity}` : i.serviceName))
    if (names.length === 0) return 'Document'
    return names.length > 2 ? `${names[0]} +${names.length - 1} more` : names.join(', ')
  },

  serviceLabel(app) {
    const bn = getLanguage() === 'bn'
    const names = (app.items ?? []).map((i) => {
      const base = bn ? (i.serviceNameBn ?? tr(i.serviceName)) : i.serviceName
      return i.quantity > 1 ? `${base} ×${i.quantity}` : base
    })
    if (names.length === 0) return tr('Document')
    return names.length > 2 ? tr('{0} +{1} more', [names[0], names.length - 1]) : names.join(', ')
  },

  serviceNames: (app) => (app.items ?? []).map((i) => i.serviceName).join(', ') || 'Document',
}
