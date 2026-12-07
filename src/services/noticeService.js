import { apiFetch } from '../api/client'
import { invalidateCache, liveFetch } from '../api/store'

const today = () => new Date().toISOString().slice(0, 10)
export const noticeStatus = (n) => (!n.published ? 'Draft' : n.date > today() ? 'Scheduled' : 'Published')

export const noticeService = {
  listAll: () => liveFetch('notices:all', () => apiFetch('/admin/notices').then((r) => r.items ?? []), []),
  listPublished: () => liveFetch('notices:published', () => apiFetch('/notices').then((r) => r.items ?? []), []),

  async save(data) {
    const path = data.id ? `/admin/notices/${encodeURIComponent(data.id)}` : '/admin/notices'
    const rec = await apiFetch(path, { method: data.id ? 'PUT' : 'POST', body: data })
    invalidateCache('notices:', 'audit:')
    return rec
  },

  async setPublished(id, published) {
    await apiFetch(`/admin/notices/${encodeURIComponent(id)}/${published ? 'publish' : 'unpublish'}`, { method: 'POST' })
    invalidateCache('notices:', 'audit:')
  },

  async remove(id) {
    await apiFetch(`/admin/notices/${encodeURIComponent(id)}`, { method: 'DELETE' })
    invalidateCache('notices:', 'audit:')
  },
}
