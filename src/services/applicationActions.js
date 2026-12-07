import { apiFetch } from '../api/client'
import { getCached, invalidateCache, setCached } from '../api/store'
import { stageMeta } from '../constants/workflow'
import { can } from './permissions'
import { workflowService } from './workflowService'

export const advanceLabel = (app) => {
  const next = workflowService.next(app)
  const cur = workflowService.current(app)?.id
  if (!next) return cur === 'collection' ? 'Mark as collected (complete application)' : 'Complete application'
  if (cur === 'submission') return 'Accept & start review'
  if (cur === 'department_verification') return 'Forward to next stage'
  if (next.id === 'final_approval') return 'Forward to final authority'
  if (next.id === 'document_preparation') return 'Send to document preparation'
  if (next.id === 'collection') return 'Mark document prepared (ready for collection)'
  return `Forward to: ${stageMeta(next.id).label}`
}

async function act(actor, id, path, method = 'POST', body = {}) {
  const cached = getCached(`app:admin:${id}`) ?? getCached(`app:owned:${actor?.id}:${id}`)
  const payload = cached?.version ? { ...body, version: cached.version } : body
  const updated = await apiFetch(path, { method, body: payload })
  if (updated?.id) {
    setCached(`app:admin:${id}`, updated)
  }
  invalidateCache('apps:', 'app:', 'notifications:', 'audit:', 'reports:')
  return updated
}

export const applicationActions = {
  advance: (actor, id, body = {}) => act(actor, id, `/admin/applications/${encodeURIComponent(id)}/advance`, 'POST', body),
  deptApprove: (actor, id, body = {}) => act(actor, id, `/admin/applications/${encodeURIComponent(id)}/department-approve`, 'POST', body),
  recommend: (actor, id, body) => act(actor, id, `/admin/applications/${encodeURIComponent(id)}/recommend`, 'POST', body),
  postProgress: (actor, id, body) => act(actor, id, `/admin/applications/${encodeURIComponent(id)}/progress`, 'POST', body),
  verifyDocuments: (actor, id, body) => act(actor, id, `/admin/applications/${encodeURIComponent(id)}/verify-documents`, 'POST', body),
  setProcessing: (actor, id, body) => act(actor, id, `/admin/applications/${encodeURIComponent(id)}/processing`, 'POST', body),
  setCollection: (actor, id, body) => act(actor, id, `/admin/applications/${encodeURIComponent(id)}/collection`, 'PUT', body),
  approve: (actor, id, body = {}) => act(actor, id, `/admin/applications/${encodeURIComponent(id)}/approve`, 'POST', body),
  reject: (actor, id, body) => act(actor, id, `/admin/applications/${encodeURIComponent(id)}/reject`, 'POST', body),
  requestCorrection: (actor, id, body) => act(actor, id, `/admin/applications/${encodeURIComponent(id)}/request-correction`, 'POST', body),
  updateStatus: (actor, id, body) => act(actor, id, `/admin/applications/${encodeURIComponent(id)}/status`, 'POST', body),
  assign: (actor, id, body) => act(actor, id, `/admin/applications/${encodeURIComponent(id)}/assign`, 'POST', body),
  forward: (actor, id, body) => act(actor, id, `/admin/applications/${encodeURIComponent(id)}/forward`, 'POST', body),
  addRemark: (actor, id, body) => act(actor, id, `/admin/applications/${encodeURIComponent(id)}/remarks`, 'POST', body),
  messageStudent: (actor, id, body) => act(actor, id, `/admin/applications/${encodeURIComponent(id)}/messages`, 'POST', body),
  ackReply: (actor, id) => act(actor, id, `/admin/applications/${encodeURIComponent(id)}/ack-reply`, 'POST', {}),
  verifyAcademic: (actor, id, body = {}) => act(actor, id, `/admin/applications/${encodeURIComponent(id)}/verify-academic`, 'POST', body),
  verifyClearance: (actor, id, body) => act(actor, id, `/admin/applications/${encodeURIComponent(id)}/verify-clearance`, 'POST', body),
  setPayment: (actor, id, body) => act(actor, id, `/admin/applications/${encodeURIComponent(id)}/payment`, 'PUT', body),

  async studentReply(student, id, { text, files = [] }) {
    const updated = await apiFetch(`/me/applications/${encodeURIComponent(id)}/replies`, {
      method: 'POST',
      body: { text, files },
    })
    if (updated?.id) setCached(`app:owned:${student.id}:${id}`, updated)
    invalidateCache('apps:', 'app:', 'notifications:', 'audit:', 'reports:')
    return updated
  },
}

export { can }
