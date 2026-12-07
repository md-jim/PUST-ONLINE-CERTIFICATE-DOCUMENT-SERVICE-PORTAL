import { APPLICATION_STATUS as S } from '../constants/status'
import { CURRENCY, OFFICE_ROUTING } from '../constants/applicationConfig'
import { STAGE_STATUS, defaultWorkflowFor, stageMeta } from '../constants/workflow'
import { assignmentFor, mergeStages } from '../utils/workflowCore'
import { students } from './students'
import { departments, offices } from './departments'
import { serviceSeed } from './services'

/*
 * Seed applications in EXACTLY the shape the wizard produces (applicationService.create),
 * with histories derived by walking each service's default workflow. This is the single
 * application store read by the student portal, public tracking and the Admin Panel.
 */
const DAY = 86400000
const bySlug = (slug) => serviceSeed.find((x) => x.slug === slug)
const DEPT_OFFICERS = { 'dept-1': 'Demo Department Officer (Dept 1)', 'dept-2': 'Demo Department Officer (Dept 2)' }

function build({ id, studentId, items, created, status: wanted, officer = null, payment = 'pending', remark = '', message = null }) {
  const stu = students.find((x) => x.id === studentId)
  const dept = departments.find((d) => d.id === stu.departmentId)
  const first = bySlug(items[0][0])
  const stages = mergeStages(items.map(([slug]) => defaultWorkflowFor(bySlug(slug).category)))
  const nextOffice = offices.find((o) => o.id === OFFICE_ROUTING[first.category])
  const app = {
    id, studentId,
    applicant: { fullName: stu.name, roll: stu.roll, registration: stu.registration, fatherName: stu.fatherName ?? '', motherName: stu.motherName ?? '', mobile: stu.mobile, email: stu.email },
    academic: { facultyId: dept.facultyId, departmentId: dept.id, degree: stu.degree, session: stu.session, examYear: '2024', passingYear: '2024' },
    items: items.map(([slug, quantity]) => ({ serviceSlug: slug, serviceName: bySlug(slug).en, serviceNameBn: bySlug(slug).bn, quantity, unitFee: null })),
    files: [{ id: `file-${id}-1`, name: 'student-id-card.jpg', size: 184320, type: 'image/jpeg', kind: 'id', addedAt: created }],
    messages: [], flags: { studentReplied: false }, verification: { academic: null, clearance: null }, resumeStatus: null,
    nextOffice: nextOffice ? { id: nextOffice.id, name: nextOffice.name } : null,
    assignedOfficerId: officer,
  }
  let status = wanted
  const t0 = new Date(created).getTime()
  const h = (st, i, by, unitId, note, extra = {}) => ({ id: `h-${id}-${i}-${st}`, type: 'status', internal: false, status: st, at: new Date(t0 + i * 2 * DAY).toISOString(), by, actor: { id: null, name: by === 'student' ? stu.name : 'Demo officer (seed data)', role: null }, unitId, note, ...extra })

  let idx
  if (status === S.COMPLETED) idx = stages.length - 1
  else if (status === S.REJECTED || status === S.CORRECTION) idx = Math.max(1, stages.findIndex((x) => x.id === 'department_verification'))
  else idx = Math.max(0, stages.findIndex((x) => STAGE_STATUS[x.id] === status))
  // A workflow without a Document Preparation stage has no "approved" stage: an approval there lands on Collection (ready).
  if (status === S.APPROVED && !stages.some((x) => STAGE_STATUS[x.id] === S.APPROVED)) { idx = stages.length - 1; status = S.READY }

  const history = [h(S.SUBMITTED, 0, 'student', null, 'Application submitted.')]
  for (let i = 1; i <= idx; i++) {
    const meta = stageMeta(stages[i].id)
    const asg = assignmentFor(stages[i], app, { departments, offices })
    history.push(h(STAGE_STATUS[stages[i].id], i, meta.handler === 'authority' ? 'admin' : meta.handler, asg.id, `Moved to: ${meta.label}`))
  }
  let last = idx
  if (status === S.COMPLETED) { history.push(h(S.COMPLETED, ++last, 'office', app.nextOffice?.id ?? null, 'Application completed.')) }
  if (status === S.REJECTED) { history.push(h(S.REJECTED, ++last, 'admin', null, 'Rejected: [reason placeholder]')) }
  if (status === S.CORRECTION) {
    app.resumeStatus = S.DEPT_REVIEW
    history.push(h(S.CORRECTION, ++last, 'department', dept.id, 'Correction requested.', { prevStatus: S.DEPT_REVIEW }))
    app.messages.push({ id: `m-${id}`, from: 'office', officeName: dept.name, senderName: DEPT_OFFICERS[dept.id] ?? 'Department officer', text: message ?? 'Please re-upload a clearer copy of your identity document. [Placeholder message]', at: history.at(-1).at })
  }
  if (remark) history.push({ id: `h-${id}-r`, type: 'remark', internal: true, status, at: new Date(t0 + (last + 0.5) * 2 * DAY).toISOString(), by: 'department', actor: { id: null, name: 'Demo officer (seed data)', role: null }, unitId: dept.id, note: '', remark })

  if (status === S.READY) { app.collection = { status: 'ready', instructions: '[Collection instructions — placeholder]', readyAt: history.at(-1).at }; app.processing = { status: 'ready', note: '', updatedAt: history.at(-1).at, by: 'Demo officer (seed data)' } }
  if (status === S.COMPLETED) { app.collection = { status: 'collected', instructions: null, collectedBy: '[Demo — collected in person]', collectedAt: history.at(-1).at } }

  const handlerIdx = Math.min(idx, stages.length - 1)
  const terminalOffice = (status === S.COMPLETED || status === S.REJECTED) && app.nextOffice
  return {
    ...app, status, createdAt: created, updatedAt: history.at(-1).at, history,
    workflow: { stages, index: idx },
    assignedTo: terminalOffice ? { type: 'office', id: app.nextOffice.id, name: app.nextOffice.name } : assignmentFor(stages[handlerIdx], app, { departments, offices }),
    payment: {
      status: payment, amount: null, currency: CURRENCY,
      method: payment === 'pending' ? null : 'Demo payment (placeholder)',
      transactionId: payment === 'pending' ? null : `DEMO-TXN-${id.slice(-4)}`,
      updatedAt: history.at(-1).at, note: 'Payment collection is not implemented in this demonstration.',
    },
  }
}

const D = (s) => `${s}T09:00:00.000Z`
export const applications = [
  build({ id: 'APP-0001', studentId: 'u-student-1', items: [['academic-transcript', 2]], created: D('2026-11-10'), status: S.DEPT_REVIEW, officer: 'u-dept-1' }),
  build({ id: 'APP-0002', studentId: 'u-student-1', items: [['studentship-certificate', 1]], created: D('2026-10-20'), status: S.READY, payment: 'paid' }),
  build({ id: 'APP-0003', studentId: 'u-student-1', items: [['testimonial', 1]], created: D('2026-11-26'), status: S.SUBMITTED }),
  build({ id: 'APP-0004', studentId: 'u-student-1', items: [['character-certificate', 1]], created: D('2026-11-15'), status: S.CORRECTION, payment: 'failed' }),
  build({ id: 'APP-0005', studentId: 'u-student-1', items: [['marksheet', 1], ['academic-transcript', 1]], created: D('2026-11-01'), status: S.APPROVED, payment: 'paid' }),
  build({ id: 'APP-0006', studentId: 'u-student-3', items: [['provisional-certificate', 1]], created: D('2026-11-18'), status: S.OFFICE_REVIEW, payment: 'paid', remark: 'Academic records checked against the register. [Demo remark]' }),
  build({ id: 'APP-0007', studentId: 'u-student-3', items: [['migration-certificate', 1]], created: D('2026-11-05'), status: S.FINAL_APPROVAL, payment: 'paid' }),
  build({ id: 'APP-0008', studentId: 'u-student-4', items: [['original-certificate', 1]], created: D('2026-09-10'), status: S.COMPLETED, payment: 'paid' }),
  build({ id: 'APP-0009', studentId: 'u-student-4', items: [['duplicate-marksheet', 1]], created: D('2026-10-02'), status: S.REJECTED, payment: 'refunded' }),
  build({ id: 'APP-0010', studentId: 'u-student-5', items: [['enrollment-certificate', 1]], created: D('2026-11-27'), status: S.SUBMITTED }),
  build({ id: 'APP-0011', studentId: 'u-student-5', items: [['security-deposit-refund', 1]], created: D('2026-11-08'), status: S.OFFICE_REVIEW, payment: 'paid' }),
  build({ id: 'APP-0012', studentId: 'u-student-3', items: [['recommendation-letter', 1]], created: D('2026-08-14'), status: S.COMPLETED, payment: 'paid' }),
  build({ id: 'APP-0013', studentId: 'u-student-4', items: [['certificate-verification', 1]], created: D('2026-11-21'), status: S.DEPT_REVIEW }),
  build({ id: 'APP-0014', studentId: 'u-student-1', items: [['medium-of-instruction-certificate', 1]], created: D('2026-08-25'), status: S.COMPLETED, payment: 'paid' }),
  build({ id: 'APP-0015', studentId: 'u-student-5', items: [['departmental-clearance', 1]], created: D('2026-10-28'), status: S.APPROVED, payment: 'paid' }),
]
