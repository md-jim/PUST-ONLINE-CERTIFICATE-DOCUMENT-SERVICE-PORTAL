import { apiFetch } from '../api/client'
import { invalidateCache, liveFetch } from '../api/store'
import { APP_CONFIG } from '../constants/config'
import { FILE_RULES } from '../constants/applicationConfig'

const DEFAULTS = { contact: { ...APP_CONFIG.contact }, files: { maxSizeMB: 2, maxFiles: 10 } }

export const settingsService = {
  get: () => liveFetch('settings:public', () => apiFetch('/settings/public'), DEFAULTS),

  apply(settingsObj = null) {
    const { files } = settingsObj ?? settingsService.get()
    if (files?.maxSizeMB) FILE_RULES.maxSizeBytes = Math.round(files.maxSizeMB * 1024 * 1024)
    if (files?.maxFiles) FILE_RULES.maxFiles = files.maxFiles
  },

  async save(next) {
    const res = await apiFetch('/admin/settings', { method: 'PUT', body: next })
    settingsService.apply(res)
    invalidateCache('settings:', 'audit:')
    return res
  },

  async resetDemo() {
    await apiFetch('/admin/reset-demo', { method: 'POST' })
    invalidateCache()
  },
}
