// Single entry point for all mock data + one-time LocalStorage seeding.
import { storage } from '../utils/storage'
import { STORAGE_KEYS } from '../constants/config'
import { defaultWorkflowFor } from '../constants/workflow'
import { users } from './users'
import { applications } from './applications'
import { documentTypes } from './documentTypes'
import { notifications } from './notifications'
import { noticeSeed } from './notices'
import { serviceSeed } from './services'
import { departments, faculties, offices } from './departments'
import { getLanguage, setLanguage } from '../i18n/translate'

export { faculties, departments, offices } from './departments'

const SEED_VERSION = 5

function seedAudit() {
  const logs = []
  for (const a of applications) {
    for (const h of a.history) {
      logs.push({
        id: `al-${h.id}`, at: h.at, actor: { id: h.actor?.id ?? null, name: h.actor?.name ?? 'System', role: h.by },
        action: h.type === 'remark' ? 'Added office remark' : h.status === 'submitted' ? 'Application submitted' : `Status changed to ${h.status}`,
        applicationId: a.id, prevStatus: h.prevStatus ?? null, newStatus: h.type === 'remark' ? null : h.status, details: h.remark || h.note || '',
      })
    }
  }
  return logs.sort((x, y) => y.at.localeCompare(x.at))
}

export function seedMockData() {
  if (storage.get(STORAGE_KEYS.SEED_VERSION) === SEED_VERSION) return
  storage.set(STORAGE_KEYS.USERS, users)
  storage.set(STORAGE_KEYS.APPLICATIONS, applications)
  storage.set(STORAGE_KEYS.DOCUMENT_TYPES, documentTypes)
  storage.set(STORAGE_KEYS.MESSAGES, [])
  storage.set(STORAGE_KEYS.NOTIFICATIONS, notifications)
  storage.set(STORAGE_KEYS.SERVICES, serviceSeed)
  storage.set(STORAGE_KEYS.WORKFLOWS, Object.fromEntries(serviceSeed.map((s) => [s.slug, defaultWorkflowFor(s.category)])))
  storage.set(STORAGE_KEYS.NOTICES, noticeSeed)
  storage.set(STORAGE_KEYS.AUDIT_LOGS, seedAudit())
  storage.set(STORAGE_KEYS.FACULTIES, faculties)
  storage.set(STORAGE_KEYS.DEPARTMENTS, departments)
  storage.set(STORAGE_KEYS.OFFICES, offices)
  storage.remove(STORAGE_KEYS.SETTINGS)
  storage.set(STORAGE_KEYS.SEED_VERSION, SEED_VERSION)
}

/** Wipe every demo key and re-seed (Settings → Reset demo data). */
export function resetDemoData() {
  const language = getLanguage() // the interface language is a preference, not demo data: keep it
  storage.clearAll()
  seedMockData()
  setLanguage(language)
}
