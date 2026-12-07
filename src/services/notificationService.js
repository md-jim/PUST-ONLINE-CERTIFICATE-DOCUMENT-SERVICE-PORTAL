import { apiFetch } from '../api/client'
import { invalidateCache, liveFetch } from '../api/store'

export const notificationService = {
  listByStudent: (studentId) =>
    liveFetch(`notifications:student:${studentId}`, () => apiFetch('/me/notifications').then((r) => r.items ?? []), []),

  async markRead(studentId, id) {
    await apiFetch(`/me/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' })
    invalidateCache(`notifications:student:${studentId}`)
  },

  async markAllRead(studentId) {
    await apiFetch('/me/notifications/read-all', { method: 'POST' })
    invalidateCache(`notifications:student:${studentId}`)
  },

  listByStaff: (staffId) =>
    liveFetch(`notifications:staff:${staffId}`, () => apiFetch('/admin/notifications').then((r) => r.items ?? []), []),

  async markReadStaff(staffId, id) {
    await apiFetch(`/admin/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' })
    invalidateCache(`notifications:staff:${staffId}`)
  },

  async markAllReadStaff(staffId) {
    await apiFetch('/admin/notifications/read-all', { method: 'POST' })
    invalidateCache(`notifications:staff:${staffId}`)
  },
}
