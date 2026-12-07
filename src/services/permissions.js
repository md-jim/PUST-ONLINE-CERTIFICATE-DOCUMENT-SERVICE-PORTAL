import { ROLES } from '../constants/roles'
import { APPLICATION_STATUS as S, TERMINAL_STATUSES } from '../constants/status'
import { tr } from '../i18n/translate'

const isSuper = (u) => u?.role === ROLES.SUPER_ADMIN
const isDept = (u) => u?.role === ROLES.DEPARTMENT_OFFICER
const isOffice = (u) => u?.role === ROLES.OFFICE_OFFICER

/** Demo role rules. Super Admin: everything. Department Officer: only their department's applications. Office Officer: applications at/through their office. */
export function scopeApps(user, apps) {
  if (isSuper(user)) return apps
  if (isDept(user)) return apps.filter((a) => a.academic.departmentId === user.departmentId)
  if (isOffice(user)) return apps.filter((a) => (a.assignedTo?.type === 'office' && a.assignedTo.id === user.officeId) || a.history.some((h) => h.unitId === user.officeId))
  return []
}
export const canView = (user, app) => scopeApps(user, [app]).length === 1

/** Is the application currently with this user's own department/office (super admin: always)? */
export function withMyUnit(user, app) {
  if (isSuper(user)) return true
  if (isDept(user)) return app.assignedTo?.type === 'department' && app.assignedTo.id === user.departmentId
  if (isOffice(user)) return app.assignedTo?.type === 'office' && app.assignedTo.id === user.officeId
  return false
}
export const isOpen = (app) => !TERMINAL_STATUSES.includes(app.status)
export const unitOfUser = (u) => (isDept(u) ? u.departmentId : isOffice(u) ? u.officeId : null)

export function can(user, app, action) {
  if (!user || !app || !canView(user, app)) return false
  const open = isOpen(app)
  const mine = withMyUnit(user, app)
  const stage = app.workflow?.stages?.[app.workflow.index]?.id
  const waiting = app.status === S.CORRECTION
  switch (action) {
    case 'remark': return true
    case 'message': return open
    case 'ackReply': return !!app.flags?.studentReplied
    case 'assign': return open && mine
    case 'correction': return open && mine && !waiting
    case 'forward': return open && mine
    case 'verifyAcademic': return open && mine && !waiting && (isDept(user) || isSuper(user)) && stage === 'department_verification'
    case 'clearance': return open && mine && !waiting && (isOffice(user) || isSuper(user)) && stage === 'clearance'
    case 'payment': return isSuper(user) || isOffice(user) // placeholder payments: office officers manage every application in their scope
    // Department officers decide at their stage with deptApprove / recommend (not the generic advance).
    case 'advance': return open && mine && !waiting && !(stage === 'final_approval' && !isSuper(user)) && !(isDept(user) && stage === 'department_verification')
    case 'deptApprove':
    case 'recommend': return open && mine && !waiting && (isDept(user) || isSuper(user)) && stage === 'department_verification'
    case 'verifyDocuments': return open && mine && !waiting && (isOffice(user) || isSuper(user)) && ['clearance', 'office_processing'].includes(stage)
    case 'processing': return open && mine && !waiting && (isOffice(user) || isSuper(user)) && ['office_processing', 'document_preparation', 'collection'].includes(stage)
    // Record / edit the hand-over (collection) details once the document is being prepared or is ready.
    case 'collectionInfo': return open && mine && !waiting && (isOffice(user) || isSuper(user)) && ['document_preparation', 'collection'].includes(stage)
    case 'progress': return open && mine && !waiting
    case 'approve': return isSuper(user) && open && ![S.APPROVED, S.READY].includes(app.status)
    case 'reject': return isSuper(user) && open
    case 'updateStatus': return isSuper(user)
    default: return false
  }
}

export function requirePermission(user, app, action) {
  if (!can(user, app, action)) throw new Error(tr('You do not have permission to perform this action on this application.'))
}

/** Module-level (non-application) permissions, e.g. managing students, officers, services, notices, settings. */
export const MODULE_ROLES = { manage: [ROLES.SUPER_ADMIN] }
export function requireRole(user, roles = MODULE_ROLES.manage) {
  if (!user || !roles.includes(user.role)) throw new Error(tr('You do not have permission to perform this action.'))
}
