import { apiFetch } from './client'

const cache = new Map()
const inflight = new Map()
let renderPendingCount = 0

export function emitStoreChange() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('pust:storage'))
  }
}

export function beginRenderTracking() {
  renderPendingCount = 0
}

export function hasPendingStoreFetch() {
  return renderPendingCount > 0
}

export function getCached(key) {
  return cache.get(key)
}

export function setCached(key, value) {
  cache.set(key, value)
}

export function invalidateCache(...prefixes) {
  if (prefixes.length === 0) {
    cache.clear()
  } else {
    for (const key of Array.from(cache.keys())) {
      if (prefixes.some((p) => key.startsWith(p))) {
        cache.delete(key)
      }
    }
  }
  emitStoreChange()
}

/**
 * Synchronous read against an async API resource.
 * Returns cached value if present; otherwise kicks off one deduplicated fetch,
 * returns `fallback`, and triggers a `pust:storage` refresh when data arrives.
 */
export function liveFetch(key, fetcher, fallback) {
  if (cache.has(key)) return cache.get(key)
  renderPendingCount++
  if (!inflight.has(key)) {
    const p = Promise.resolve()
      .then(fetcher)
      .then((val) => {
        cache.set(key, val)
      })
      .catch((err) => {
        if (err?.status === 404) cache.set(key, null)
      })
      .finally(() => {
        inflight.delete(key)
        emitStoreChange()
      })
    inflight.set(key, p)
  }
  return fallback
}

export async function preloadReferenceData() {
  try {
    const [facs, depts, offs, svcs, settings, notices] = await Promise.all([
      apiFetch('/faculties').then((r) => r.items ?? []),
      apiFetch('/departments').then((r) => r.items ?? []),
      apiFetch('/offices').then((r) => r.items ?? []),
      apiFetch('/services').then((r) => r.items ?? []),
      apiFetch('/settings/public'),
      apiFetch('/notices').then((r) => r.items ?? []),
    ])
    cache.set('org:faculties', facs)
    cache.set('org:departments', depts)
    cache.set('org:offices', offs)
    cache.set('services:active', svcs)
    cache.set('settings:public', settings)
    cache.set('notices:published', notices)
    emitStoreChange()
    return { settings }
  } catch {
    return null
  }
}
