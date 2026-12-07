import { apiFetch, getAccessToken, getStoredSession, setAccessToken, setStoredSession } from '../api/client'
import { invalidateCache } from '../api/store'

export const authService = {
  getSession: () => getStoredSession(),

  async loginStudent({ roll, registration, password }) {
    const data = await apiFetch('/auth/student/login', {
      method: 'POST',
      body: { roll, registration, password },
    })
    setAccessToken(data.accessToken)
    setStoredSession(data.user)
    invalidateCache()
    return data.user
  },

  async loginStaff({ email, password }) {
    const data = await apiFetch('/auth/staff/login', {
      method: 'POST',
      body: { email, password },
    })
    setAccessToken(data.accessToken)
    setStoredSession(data.user)
    invalidateCache()
    return data.user
  },

  async requestPasswordReset(values = {}) {
    await apiFetch('/auth/password-reset', { method: 'POST', body: values })
    return true
  },

  async refreshSession() {
    try {
      const data = await apiFetch('/auth/me')
      if (data?.user) setStoredSession(data.user)
      return data?.user ?? null
    } catch {
      return getStoredSession()
    }
  },

  async syncSession() {
    const current = getStoredSession()
    if (!current && !getAccessToken()) return null
    try {
      const data = await apiFetch('/auth/me')
      if (!data?.user || data.user.active === false) {
        setAccessToken('')
        setStoredSession(null)
        return null
      }
      if (JSON.stringify(data.user) !== JSON.stringify(current)) {
        setStoredSession(data.user)
      }
      return data.user
    } catch (err) {
      if (err?.status === 401) {
        setAccessToken('')
        setStoredSession(null)
        return null
      }
      return current
    }
  },

  async logout() {
    try {
      await apiFetch('/auth/logout', { method: 'POST' })
    } catch { /* ignore network errors during logout */ }
    setAccessToken('')
    setStoredSession(null)
    invalidateCache()
  },
}
