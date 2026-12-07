import { APP_CONFIG } from '../constants/config'

const k = (key) => `${APP_CONFIG.storagePrefix}${key}`

export const storage = {
  get(key, fallback = null) {
    try {
      const raw = window.localStorage.getItem(k(key))
      return raw === null ? fallback : JSON.parse(raw)
    } catch {
      return fallback
    }
  },
  set(key, value) {
    try {
      window.localStorage.setItem(k(key), JSON.stringify(value))
      window.dispatchEvent(new Event('pust:storage')) // lets useLiveData() refresh subscribers
      return true
    } catch {
      return false
    }
  },
  remove(key) {
    try { window.localStorage.removeItem(k(key)) } catch { /* ignore */ }
  },
  clearAll() {
    try {
      Object.keys(window.localStorage)
        .filter((key) => key.startsWith(APP_CONFIG.storagePrefix))
        .forEach((key) => window.localStorage.removeItem(key))
    } catch { /* ignore */ }
  },
}
