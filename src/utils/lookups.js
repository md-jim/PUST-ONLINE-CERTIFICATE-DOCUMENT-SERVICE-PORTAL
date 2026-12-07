import { orgService } from '../services/orgService'
import { tr } from '../i18n/translate'

// Display helpers: names are translated when they are known seed names (e.g. "Faculty 1 [placeholder]"), otherwise shown as entered.
export const facultyName = (id) => tr(orgService.getFaculties().find((f) => f.id === id)?.name ?? '—')
export const departmentName = (id) => tr(orgService.getDepartment(id)?.name ?? '—')
