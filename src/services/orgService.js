import { apiFetch } from '../api/client'
import { invalidateCache, liveFetch } from '../api/store'

export const orgService = {
  getFaculties: () => liveFetch('org:faculties', () => apiFetch('/faculties').then((r) => r.items ?? []), []),
  getDepartments: () => liveFetch('org:departments', () => apiFetch('/departments').then((r) => r.items ?? []), []),
  getOffices: () => liveFetch('org:offices', () => apiFetch('/offices').then((r) => r.items ?? []), []),
  getDepartment: (id) => orgService.getDepartments().find((d) => d.id === id) ?? null,
  getOffice: (id) => orgService.getOffices().find((o) => o.id === id) ?? null,

  async saveDepartment({ id, name, facultyId }) {
    const path = id ? `/admin/departments/${encodeURIComponent(id)}` : '/admin/departments'
    const rec = await apiFetch(path, { method: id ? 'PUT' : 'POST', body: { name, facultyId } })
    invalidateCache('org:', 'audit:')
    return rec
  },

  async saveOffice({ id, name }) {
    const path = id ? `/admin/offices/${encodeURIComponent(id)}` : '/admin/offices'
    const rec = await apiFetch(path, { method: id ? 'PUT' : 'POST', body: { name } })
    invalidateCache('org:', 'audit:')
    return rec
  },
}
