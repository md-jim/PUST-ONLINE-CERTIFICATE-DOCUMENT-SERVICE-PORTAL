import { apiFetch, getStoredSession } from '../api/client'
import { invalidateCache, liveFetch } from '../api/store'
import { isAdminRole } from '../constants/roles'
import { SERVICE_CATEGORIES } from '../mockData/services'

export { SERVICE_CATEGORIES }
export const getCategory = (id) => SERVICE_CATEGORIES.find((c) => c.id === id)

export const getServices = () => {
  const user = getStoredSession()
  if (user && isAdminRole(user.role) && user.role === 'super_admin') {
    return liveFetch('services:all', () => apiFetch('/admin/services').then((r) => r.items ?? []), [])
  }
  return getActiveServices()
}

export const getActiveServices = () =>
  liveFetch('services:active', () => apiFetch('/services').then((r) => r.items ?? []), [])

export const getServiceBySlug = (slug) => {
  if (!slug) return null
  const list = getServices()
  const hit = list.find((s) => s.slug === slug) ?? getActiveServices().find((s) => s.slug === slug)
  if (hit) return hit
  return liveFetch(`service:${slug}`, () => apiFetch(`/services/${encodeURIComponent(slug)}`), null)
}

export const serviceCatalog = {
  async save(data) {
    const payload = {
      ...data,
      requiredDocuments: Array.isArray(data.requiredDocuments)
        ? data.requiredDocuments
        : String(data.requiredDocuments ?? '').split('\n').map((x) => x.trim()).filter(Boolean),
      fee: data.fee === '' || data.fee === null || data.fee === undefined ? null : Number(data.fee),
    }
    const path = data.slug ? `/admin/services/${encodeURIComponent(data.slug)}` : '/admin/services'
    const rec = await apiFetch(path, { method: data.slug ? 'PUT' : 'POST', body: payload })
    invalidateCache('services:', 'service:', 'workflows:', 'audit:')
    return rec
  },

  async setActive(slug, active) {
    await apiFetch(`/admin/services/${encodeURIComponent(slug)}/${active ? 'activate' : 'deactivate'}`, { method: 'POST' })
    invalidateCache('services:', 'service:', 'audit:')
  },

  async remove(slug) {
    await apiFetch(`/admin/services/${encodeURIComponent(slug)}`, { method: 'DELETE' })
    invalidateCache('services:', 'service:', 'workflows:', 'audit:')
  },
}
