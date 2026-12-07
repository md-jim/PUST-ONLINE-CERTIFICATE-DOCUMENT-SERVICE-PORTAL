import { apiFetch, getStoredSession } from '../api/client'
import { invalidateCache, liveFetch } from '../api/store'
import { ROLES } from '../constants/roles'

export const studentService = {
  async save(data) {
    const path = data.id ? `/admin/students/${encodeURIComponent(data.id)}` : '/admin/students'
    const rec = await apiFetch(path, { method: data.id ? 'PUT' : 'POST', body: data })
    invalidateCache('students:', 'student:profile:', 'audit:')
    return rec
  },

  async register(data) {
    const res = await apiFetch('/students/register', { method: 'POST', body: data })
    return res.user
  },

  async setActive(id, active) {
    await apiFetch(`/admin/students/${encodeURIComponent(id)}/${active ? 'activate' : 'deactivate'}`, { method: 'POST' })
    invalidateCache('students:', 'student:profile:', 'audit:')
  },

  list: () => liveFetch('students:list', () => apiFetch('/admin/students').then((r) => r.items ?? []), []),

  getProfile(id) {
    const user = getStoredSession()
    const path = user?.role === ROLES.STUDENT ? '/me/profile' : `/admin/students/${encodeURIComponent(id)}`
    return liveFetch(`student:profile:${id}`, () => apiFetch(path), undefined)
  },

  async fetchProfile(id) {
    const user = getStoredSession()
    const path = user?.role === ROLES.STUDENT ? '/me/profile' : `/admin/students/${encodeURIComponent(id)}`
    return apiFetch(path)
  },

  async updateContact(id, { email, mobile }) {
    const res = await apiFetch('/me/profile', { method: 'PATCH', body: { email, mobile } })
    invalidateCache('student:profile:', `student:profile:${id}`)
    return res.user
  },
}
