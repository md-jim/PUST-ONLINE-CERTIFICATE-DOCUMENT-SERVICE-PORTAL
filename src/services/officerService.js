import { apiFetch } from '../api/client'
import { invalidateCache, liveFetch } from '../api/store'
import { ROLES } from '../constants/roles'

export const officerService = {
  list: () => liveFetch('officers:list', () => apiFetch('/admin/officers').then((r) => r.items ?? []), []),
  get: (id) => officerService.list().find((o) => o.id === id) ?? null,

  eligibleFor(assignedTo) {
    return officerService.list().filter((o) => o.active !== false && (
      o.role === ROLES.SUPER_ADMIN ||
      (assignedTo?.type === 'department' && o.role === ROLES.DEPARTMENT_OFFICER && o.departmentId === assignedTo.id) ||
      (assignedTo?.type === 'office' && o.role === ROLES.OFFICE_OFFICER && o.officeId === assignedTo.id)
    ))
  },

  async save(data) {
    const path = data.id ? `/admin/officers/${encodeURIComponent(data.id)}` : '/admin/officers'
    const rec = await apiFetch(path, { method: data.id ? 'PUT' : 'POST', body: data })
    invalidateCache('officers:', 'audit:')
    return rec
  },

  async setActive(id, active) {
    await apiFetch(`/admin/officers/${encodeURIComponent(id)}/${active ? 'activate' : 'deactivate'}`, { method: 'POST' })
    invalidateCache('officers:', 'audit:')
  },
}
