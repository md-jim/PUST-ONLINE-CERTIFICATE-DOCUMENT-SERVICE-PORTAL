import { apiFetch } from '../api/client'
import { liveFetch } from '../api/store'
import { getLanguage, localeFor } from '../i18n/translate'
import { APPLICATION_STATUS as S, REVIEW_STATUSES, STATUS_META } from '../constants/status'
import { orgService } from './orgService'
import { can } from './permissions'
import { ROLES } from '../constants/roles'

const count = (apps, fn) => apps.filter(fn).length

export function adminStats(apps) {
  return {
    total: apps.length,
    new: count(apps, (a) => a.status === S.SUBMITTED),
    pending: count(apps, (a) => REVIEW_STATUSES.includes(a.status) && !a.assignedOfficerId),
    underReview: count(apps, (a) => REVIEW_STATUSES.includes(a.status) && !!a.assignedOfficerId),
    correction: count(apps, (a) => a.status === S.CORRECTION),
    approved: count(apps, (a) => [S.APPROVED, S.READY].includes(a.status)),
    completed: count(apps, (a) => a.status === S.COMPLETED),
    rejected: count(apps, (a) => a.status === S.REJECTED),
  }
}

export const isPendingQueue = (a) => REVIEW_STATUSES.includes(a.status) && !a.assignedOfficerId

export const statusDistribution = (apps) =>
  Object.entries(STATUS_META).filter(([k]) => k !== 'draft').map(([k, m]) => ({ key: k, label: m.label, value: count(apps, (a) => a.status === k) })).filter((r) => r.value > 0)

export function byDepartment(apps) {
  const depts = orgService.getDepartments()
  return depts.map((d) => ({ label: d.name, value: count(apps, (a) => a.academic.departmentId === d.id) })).filter((r) => r.value > 0)
}

export function byDocumentType(apps) {
  const m = new Map()
  apps.forEach((a) => a.items.forEach((i) => m.set(i.serviceName, (m.get(i.serviceName) ?? 0) + 1)))
  return [...m.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value)
}

export function byMonth(apps, n = 6) {
  const now = new Date()
  const rows = []
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    rows.push({ key, label: d.toLocaleString(localeFor(getLanguage()), { month: 'short', year: '2-digit' }), value: count(apps, (a) => a.createdAt.startsWith(key)) })
  }
  return rows
}

export const completedVsPending = (apps) => [
  { label: 'Completed', value: count(apps, (a) => a.status === S.COMPLETED) },
  { label: 'Pending (open)', value: count(apps, (a) => ![S.COMPLETED, S.REJECTED].includes(a.status)) },
  { label: 'Rejected', value: count(apps, (a) => a.status === S.REJECTED) },
]

export function pendingTasks(user, apps) {
  const t = []
  const add = (n, text, to) => { if (n > 0) t.push({ n, text, to }) }
  add(count(apps, (a) => a.status === S.SUBMITTED && can(user, a, 'advance')), 'new applications waiting to be accepted', '/admin/applications/new')
  add(count(apps, (a) => a.flags?.studentReplied), 'applications with a new student reply', '/admin/applications')
  add(count(apps, (a) => isPendingQueue(a) && can(user, a, 'assign')), 'applications in the queue with no officer assigned', '/admin/applications/pending')
  if (user.role === ROLES.SUPER_ADMIN) add(count(apps, (a) => a.status === S.FINAL_APPROVAL), 'applications awaiting final approval', '/admin/applications')
  if (user.role !== ROLES.DEPARTMENT_OFFICER) add(count(apps, (a) => a.payment?.status === 'pending' && can(user, a, 'payment')), 'payments still pending', '/admin/payments')
  if (user.role === ROLES.DEPARTMENT_OFFICER) add(count(apps, (a) => can(user, a, 'deptApprove')), 'applications awaiting your department decision', '/admin/applications')
  if (user.role === ROLES.OFFICE_OFFICER) {
    add(count(apps, (a) => can(user, a, 'verifyDocuments') && !a.verification?.documents?.ok), 'applications needing supporting-document verification', '/admin/applications')
    add(count(apps, (a) => a.status === S.READY && can(user, a, 'advance')), 'documents ready for collection hand-over', '/admin/applications')
  }
  add(count(apps, (a) => a.status === S.CORRECTION), 'applications waiting for a student correction', '/admin/applications')
  return t
}

export function recentActivities(user, limit = 6) {
  const summary = liveFetch(`reports:summary:${user?.id ?? 'anon'}`, () => apiFetch('/admin/reports/summary'), { recentActivities: [] })
  return (summary?.recentActivities ?? []).slice(0, limit)
}
