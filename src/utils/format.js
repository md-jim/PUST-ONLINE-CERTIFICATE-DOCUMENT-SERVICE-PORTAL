import { getLanguage, localeFor } from '../i18n/translate'

export const formatDate = (iso) =>
  iso ? new Intl.DateTimeFormat(localeFor(getLanguage()), { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(iso)) : '—'

export const makeId = (prefix = 'id') =>
  `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

export const formatDateTime = (iso) =>
  iso ? new Intl.DateTimeFormat(localeFor(getLanguage()), { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso)) : '—'

export const formatTime = (iso) =>
  iso ? new Intl.DateTimeFormat(localeFor(getLanguage()), { hour: '2-digit', minute: '2-digit' }).format(new Date(iso)) : ''

export function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}
