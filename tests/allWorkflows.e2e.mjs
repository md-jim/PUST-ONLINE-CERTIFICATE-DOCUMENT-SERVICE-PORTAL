// Drives EVERY document service through its own configured workflow, from student submission to collection,
// acting as the officer who owns each stage. Run: npm run test:workflows
import './register.mjs'
const SRC = new URL('../src/', import.meta.url).href
const imp = (p) => import(SRC + p)
const { seedMockData } = await imp('mockData/index.js')
const { applicationService: AS } = await imp('services/applicationService.js')
const { applicationActions: A } = await imp('services/applicationActions.js')
const { authService } = await imp('services/authService.js')
const { notificationService: N } = await imp('services/notificationService.js')
const { getActiveServices } = await imp('services/serviceCatalog.js')
const { storage } = await imp('utils/storage.js')
seedMockData()
let fails = 0
const ok = (c, m) => { if (!c) { fails++; console.log('  FAIL:', m) } else console.log('  ok:', m) }

const staff = []
for (const e of ['super', 'dept', 'dept2', 'office', 'exam', 'accounts']) staff.push(await authService.loginStaff({ email: `${e}@demo.test`, password: 'demo1234' }))
const sup = staff[0]
const stu = await authService.loginStudent({ roll: 'DEMO-0001', registration: 'REG-DEMO-0001', password: 'demo1234' })
const prof = storage.get('users').find((u) => u.id === stu.id)
const actorFor = (unit) => (!unit || unit.type === 'authority' ? sup : unit.type === 'department' ? staff.find((o) => o.departmentId === unit.id) : staff.find((o) => o.officeId === unit.id))
const stageOf = (a) => a.workflow.stages[a.workflow.index]?.id

function drive(id) {
  const visited = []
  for (let guard = 0; guard < 25; guard++) {
    const a = AS.getById(id)
    if (a.status === 'completed') return visited
    const stage = stageOf(a); if (visited.at(-1) !== stage) visited.push(stage)
    const who = actorFor(a.assignedTo)
    if (!who) throw new Error(`no officer for ${a.assignedTo?.name} at ${stage}`)
    switch (stage) {
      case 'submission': A.advance(who, id, {}); break
      case 'department_verification': A.verifyAcademic(who, id, {}); A.deptApprove(who, id, {}); break
      case 'clearance': A.verifyClearance(who, id, { result: 'verified' }); A.advance(who, id, {}); break
      case 'office_processing': A.verifyDocuments(who, id, { result: 'verified' }); A.setProcessing(who, id, { status: 'in_progress' }); A.advance(who, id, {}); break
      case 'final_approval': A.approve(sup, id, { note: 'approved' }); break
      case 'document_preparation': A.setCollection(who, id, { instructions: 'Counter 3, bring your ID' }); A.advance(who, id, {}); break
      case 'collection': A.advance(who, id, { collectedBy: 'Self (ID checked)' }); break
      default: throw new Error('unknown stage ' + stage)
    }
  }
  throw new Error('did not finish: ' + id)
}

const base = {
  personal: { fullName: prof.name, roll: prof.roll, registration: prof.registration, fatherName: 'Father', motherName: 'Mother', mobile: '01712345678', email: 'a@b.co' },
  academic: { facultyId: 'fac-1', departmentId: prof.departmentId, degree: prof.degree, session: prof.session, examYear: '2024', passingYear: '2025' },
  files: [{ id: 'f1', name: 'id.pdf', size: 1000, type: 'application/pdf' }],
}
const services = getActiveServices()
console.log(`\n${services.length} active document services, each completed through its own workflow`)
const shapes = new Set()
for (const svc of services) {
  const app = AS.create({ studentId: stu.id, ...base, items: [{ serviceSlug: svc.slug, quantity: 1 }] })
  const expected = app.workflow.stages.map((s) => s.id)
  shapes.add(expected.join('>'))
  let visited
  try { visited = drive(app.id) } catch (e) { ok(false, `${svc.slug}: ${e.message}`); continue }
  const done = AS.getById(app.id)
  const histStatuses = done.history.filter((h) => h.type === 'status').map((h) => h.status)
  ok(done.status === 'completed' && visited.join('>') === expected.join('>') && done.collection?.collectedBy && histStatuses.at(-1) === 'completed' && histStatuses[0] === 'submitted',
    `${svc.slug.padEnd(30)} ${expected.length} stages: ${expected.map((x) => x.slice(0, 4)).join('→')} → completed`)
}
ok(shapes.size >= 3, `${shapes.size} different workflow shapes were exercised`)
const mine = N.listByStudent(stu.id)
ok(mine.filter((n) => n.type === 'ready_for_collection').length >= services.length, 'the student was told each document was ready for collection')
ok(AS.list().filter((a) => a.studentId === stu.id && a.status === 'completed').length >= services.length, 'every application is completed in the shared store')


console.log('\nMixed and branching cases')
const mixed = AS.create({ studentId: stu.id, ...base, items: [{ serviceSlug: 'original-certificate', quantity: 2 }, { serviceSlug: 'return-of-original-documents', quantity: 1 }] })
const mixedStages = mixed.workflow.stages.map((s) => s.id)
ok(new Set(mixedStages).size === mixedStages.length && mixedStages[0] === 'submission' && mixedStages.at(-1) === 'collection', `two services with different workflows merge into one ordered pipeline (${mixedStages.map((x) => x.slice(0, 4)).join('→')})`)
try { drive(mixed.id); ok(AS.getById(mixed.id).status === 'completed', 'the merged application completes') } catch (e) { ok(false, 'merged application: ' + e.message) }

// rejection at final approval ends the application and tells the student
const rej = AS.create({ studentId: stu.id, ...base, items: [{ serviceSlug: 'migration-certificate', quantity: 1 }] })
for (let i = 0; i < 12 && stageOf(AS.getById(rej.id)) !== 'final_approval'; i++) {
  const a = AS.getById(rej.id); const who = actorFor(a.assignedTo); const st = stageOf(a)
  if (st === 'submission') A.advance(who, rej.id, {}); else if (st === 'department_verification') { A.verifyAcademic(who, rej.id, {}); A.deptApprove(who, rej.id, {}) } else if (st === 'office_processing') { A.verifyDocuments(who, rej.id, { result: 'verified' }); A.advance(who, rej.id, {}) } else break
}
A.reject(sup, rej.id, { reason: 'Records do not match.' })
ok(AS.getById(rej.id).status === 'rejected' && N.listByStudent(stu.id).some((n) => n.applicationId === rej.id && n.type === 'rejected'), 'rejection at final approval closes the application and notifies the student')
try { A.advance(sup, rej.id, {}); ok(false, 'rejected application should not advance') } catch { ok(true, 'a rejected application cannot be advanced') }

// a correction request can be raised at any open stage and the application resumes exactly where it was
const cor = AS.create({ studentId: stu.id, ...base, items: [{ serviceSlug: 'academic-transcript', quantity: 1 }] })
A.advance(sup, cor.id, {}); A.verifyAcademic(actorFor(AS.getById(cor.id).assignedTo), cor.id, {}); A.deptApprove(actorFor(AS.getById(cor.id).assignedTo), cor.id, {})
const beforeStage = stageOf(AS.getById(cor.id)); const officer = actorFor(AS.getById(cor.id).assignedTo)
A.requestCorrection(officer, cor.id, { message: 'Upload a clearer copy.' })
ok(AS.getById(cor.id).status === 'correction_requested', 'correction can be requested at the clearance stage')
A.studentReply(stu, cor.id, { text: 'Done.' })
ok(stageOf(AS.getById(cor.id)) === beforeStage && AS.getById(cor.id).status === 'office_review', 'after the student replies the application resumes at the same stage')

console.log(fails === 0 ? '\nALL WORKFLOW CHECKS PASSED' : `\n${fails} WORKFLOW CHECK(S) FAILED`)
process.exit(fails === 0 ? 0 : 1)
