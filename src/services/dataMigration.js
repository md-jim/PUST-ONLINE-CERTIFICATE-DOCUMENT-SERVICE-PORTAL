import { storage } from '../utils/storage'
import { STORAGE_KEYS } from '../constants/config'
import { APPLICATION_STATUS as S } from '../constants/status'
import { STAGE_STATUS } from '../constants/workflow'
import { assignmentFor } from '../utils/workflowCore'
import { orgService } from './orgService'

/** Statuses that are tied to one workflow stage (the others — draft, correction, rejected, completed — are not). */
const STAGE_BOUND = [S.SUBMITTED, S.DEPT_REVIEW, S.OFFICE_REVIEW, S.FINAL_APPROVAL, S.APPROVED, S.READY]

/** Bring one stored application up to the current shape and make its status / workflow stage / handler agree. */
export function repairApplication(app, orgs) {
  const a = { ...app }
  a.history = Array.isArray(a.history) ? a.history : []
  a.messages = Array.isArray(a.messages) ? a.messages : []
  a.files = Array.isArray(a.files) ? a.files : []
  a.items = Array.isArray(a.items) ? a.items : []
  a.flags = { studentReplied: false, ...(a.flags ?? {}) }
  a.verification = { academic: null, clearance: null, documents: null, departmentApproval: null, ...(a.verification ?? {}) }
  a.assignedOfficerId = a.assignedOfficerId ?? null
  a.resumeStatus = a.resumeStatus ?? null
  const stages = a.workflow?.stages
  if (!Array.isArray(stages) || stages.length === 0) return a // nothing safe to infer without a workflow snapshot

  let index = Number.isInteger(a.workflow.index) ? Math.min(Math.max(a.workflow.index, 0), stages.length - 1) : 0
  let status = a.status
  if (STAGE_BOUND.includes(status) && STAGE_STATUS[stages[index].id] !== status) {
    const match = stages.findIndex((s) => STAGE_STATUS[s.id] === status)
    if (match >= 0) index = match
    else if (status === S.APPROVED) { // workflow has no Document Preparation stage: an approval ends on Collection (ready)
      const col = stages.findIndex((s) => s.id === 'collection')
      index = col >= 0 ? col : stages.length - 1
      status = S.READY
    }
    if (index !== a.workflow.index || status !== a.status) a.assignedTo = assignmentFor(stages[index], a, orgs)
  }
  a.workflow = { ...a.workflow, index }
  a.status = status
  if (a.status === S.READY && !a.collection) a.collection = { status: 'ready', instructions: null, readyAt: a.updatedAt ?? a.createdAt }
  return a
}

/** Runs on every app start (after seeding). Idempotent; only writes when something actually changed. */
export function repairStoredData() {
  const apps = storage.get(STORAGE_KEYS.APPLICATIONS, [])
  if (!Array.isArray(apps) || apps.length === 0) return
  const orgs = { departments: orgService.getDepartments(), offices: orgService.getOffices() }
  const fixed = apps.map((a) => repairApplication(a, orgs))
  if (JSON.stringify(fixed) !== JSON.stringify(apps)) storage.set(STORAGE_KEYS.APPLICATIONS, fixed)
}
