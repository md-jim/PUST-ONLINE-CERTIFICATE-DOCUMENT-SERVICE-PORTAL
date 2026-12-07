import { apiFetch } from '../api/client'
import { invalidateCache, liveFetch, setCached } from '../api/store'

export const draftService = {
  get: (studentId) => liveFetch(`draft:${studentId}`, () => apiFetch('/me/draft').then((r) => r.draft ?? null), null),
  fetch: () => apiFetch('/me/draft').then((r) => r.draft ?? null),

  async save(studentId, { values, step }) {
    const res = await apiFetch('/me/draft', { method: 'PUT', body: { values, step } })
    const updatedAt = res?.updatedAt ?? new Date().toISOString()
    setCached(`draft:${studentId}`, { values, step, updatedAt })
    return updatedAt
  },

  async clear(studentId) {
    await apiFetch('/me/draft', { method: 'DELETE' })
    setCached(`draft:${studentId}`, null)
    invalidateCache(`draft:${studentId}`)
  },
}
