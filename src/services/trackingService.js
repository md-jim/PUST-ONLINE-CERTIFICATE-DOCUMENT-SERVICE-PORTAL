import { apiFetch } from '../api/client'
import { liveFetch } from '../api/store'

export const trackingService = {
  lookup({ applicationId, studentId }) {
    const appID = String(applicationId ?? '').trim()
    const stuID = String(studentId ?? '').trim()
    if (!appID || !stuID) return undefined
    const q = new URLSearchParams({ applicationId: appID, studentId: stuID }).toString()
    return liveFetch(`track:${appID.toLowerCase()}:${stuID.toLowerCase()}`, () => apiFetch(`/public/track?${q}`), undefined)
  },
}
