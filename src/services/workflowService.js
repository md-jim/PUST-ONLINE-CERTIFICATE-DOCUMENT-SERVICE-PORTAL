import { apiFetch } from '../api/client'
import { invalidateCache, liveFetch } from '../api/store'
import { STAGE_STATUS, defaultWorkflowFor } from '../constants/workflow'
import { assignmentFor, mergeStages } from '../utils/workflowCore'
import { getServiceBySlug } from './serviceCatalog'
import { orgService } from './orgService'

export const workflowService = {
  get(slug) {
    if (!slug) return []
    const svc = getServiceBySlug(slug)
    const fallback = defaultWorkflowFor(svc?.category)
    const map = liveFetch('workflows:all', () => apiFetch('/admin/workflows').then((r) => r.workflows ?? {}), null)
    if (map && map[slug]) return map[slug]
    return fallback
  },

  defaultFor: (slug) => defaultWorkflowFor(getServiceBySlug(slug)?.category),

  async save(slug, stages) {
    const res = await apiFetch(`/admin/workflows/${encodeURIComponent(slug)}`, {
      method: 'PUT',
      body: { stages: stages.map((s) => ({ id: s.id, officeId: s.officeId || null })) },
    })
    invalidateCache('workflows:', 'audit:')
    return res?.stages ?? stages
  },

  buildSnapshot: (items) => ({ stages: mergeStages(items.map((i) => workflowService.get(i.serviceSlug))), index: 0 }),
  stageStatus: (id) => STAGE_STATUS[id],
  current: (app) => app.workflow?.stages?.[app.workflow.index] ?? null,
  next: (app) => app.workflow?.stages?.[app.workflow.index + 1] ?? null,
  assignmentFor: (app, idx) => assignmentFor(app.workflow.stages[idx], app, { departments: orgService.getDepartments(), offices: orgService.getOffices() }),
}
