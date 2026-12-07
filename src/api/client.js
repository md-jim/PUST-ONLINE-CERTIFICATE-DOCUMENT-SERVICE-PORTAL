import { tr } from '../i18n/translate'

const TOKEN_KEY = 'pust-portal:accessToken'
const SESSION_KEY = 'pust-portal:session'

let refreshPromise = null
const sessionListeners = new Set()

export function getAccessToken() {
  try {
    return window.sessionStorage?.getItem(TOKEN_KEY) || ''
  } catch {
    return ''
  }
}

export function setAccessToken(token) {
  try {
    if (token) window.sessionStorage?.setItem(TOKEN_KEY, token)
    else window.sessionStorage?.removeItem(TOKEN_KEY)
  } catch { /* ignore */ }
}

export function getStoredSession() {
  try {
    const raw = window.localStorage?.getItem(SESSION_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function setStoredSession(user) {
  try {
    if (user) window.localStorage?.setItem(SESSION_KEY, JSON.stringify(user))
    else window.localStorage?.removeItem(SESSION_KEY)
  } catch { /* ignore */ }
  sessionListeners.forEach((fn) => fn(user))
}

export function subscribeSession(fn) {
  sessionListeners.add(fn)
  return () => sessionListeners.delete(fn)
}

async function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const res = await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        credentials: 'include',
      })
      if (!res.ok) {
        setAccessToken('')
        setStoredSession(null)
        return null
      }
      const data = await res.json()
      setAccessToken(data.accessToken || '')
      if (data.user) setStoredSession(data.user)
      return data.accessToken || null
    })().finally(() => {
      refreshPromise = null
    })
  }
  return refreshPromise
}

export async function apiFetch(path, { method = 'GET', body, isFormData = false, retry = true } = {}) {
  const url = path.startsWith('/api/') ? path : `/api/v1${path}`
  const headers = {}
  const token = getAccessToken()
  if (token) headers.Authorization = `Bearer ${token}`
  if (!isFormData && body !== undefined) headers['Content-Type'] = 'application/json'

  const res = await fetch(url, {
    method,
    headers,
    credentials: 'include',
    body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
  })

  if (res.status === 401 && retry && !url.includes('/auth/')) {
    const nextToken = await refreshAccessToken()
    if (nextToken) {
      return apiFetch(path, { method, body, isFormData, retry: false })
    }
  }

  let data = null
  const ct = res.headers.get('content-type') || ''
  if (ct.includes('application/json')) {
    data = await res.json()
  }

  if (!res.ok) {
    const msg = data?.error?.message || `Request failed (${res.status}).`
    const err = new Error(tr(msg))
    err.status = res.status
    err.code = data?.error?.code
    throw err
  }
  return data
}
