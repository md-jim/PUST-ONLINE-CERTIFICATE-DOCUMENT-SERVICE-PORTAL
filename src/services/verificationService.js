import { apiFetch } from '../api/client'
import { liveFetch } from '../api/store'

export const verificationService = {
  verify(applicationId) {
    const id = String(applicationId ?? '').trim().toUpperCase()
    if (!id) return undefined
    return liveFetch(`verify:${id}`, () => apiFetch(`/public/verify/${encodeURIComponent(id)}`), undefined)
  },
}
