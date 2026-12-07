// End-to-end check of the whole certificate workflow through the real shared services (no browser needed).
// Run: npm run test:workflow
import './register.mjs'
const SRC = new URL('../src/', import.meta.url).href
const imp = (p) => import(SRC + p)
const { seedMockData } = await imp('mockData/index.js')
const { applicationService: AS, studentHistory, visibleHistory } = await imp('services/applicationService.js')
const { applicationActions: A, can } = await imp('services/applicationActions.js')
const { authService } = await imp('services/authService.js')
const { notificationService: N } = await imp('services/notificationService.js')
const { trackingService } = await imp('services/trackingService.js')
const { officerService } = await imp('services/officerService.js')
const { workflowService } = await imp('services/workflowService.js')
const { auditService } = await imp('services/auditService.js')
const { storage } = await imp('utils/storage.js')
seedMockData()
let fails = 0
const ok = (c, m) => { if (!c) { fails++; console.log('  FAIL:', m) } else console.log('  ok:', m) }
const throws = (fn, m) => { try { fn(); fails++; console.log('  FAIL (no throw):', m) } catch (e) { console.log('  ok (blocked):', m, '->', e.message) } }
const login = async (e) => authService.loginStaff({ email: e, password: 'demo1234' })
const stu = await authService.loginStudent({ roll: 'DEMO-0001', registration: 'REG-DEMO-0001', password: 'demo1234' })
const sup = await login('super@demo.test'), dept = await login('dept@demo.test'), dept2 = await login('dept2@demo.test')
const reg = await login('office@demo.test'), exam = await login('exam@demo.test'), acc = await login('accounts@demo.test')
const st = (id) => { const a = AS.getById(id); return `${a.status} @${workflowService.current(a)?.id} -> ${a.assignedTo?.name}` }

console.log('\n1. Student submits (academic-transcript, academic workflow)')
const profile = storage.get('users').find((u) => u.id === stu.id)
const app = AS.create({ studentId: stu.id,
  personal: { fullName: profile.name, roll: profile.roll, registration: profile.registration, fatherName: 'F', motherName: 'M', mobile: '01712345678', email: 'a@b.co' },
  academic: { facultyId: 'fac-1', departmentId: profile.departmentId, degree: profile.degree, session: profile.session, examYear: '2024', passingYear: '2025' },
  items: [{ serviceSlug: 'academic-transcript', quantity: 1 }], files: [{ id: 'f1', name: 'a.pdf', size: 1000, type: 'application/pdf' }] })
const id = app.id; console.log(' ', id, st(id))
ok(AS.listByStudent(stu.id).some((a) => a.id === id), 'student sees it')
ok(AS.listScoped(sup).some((a) => a.id === id), 'super admin sees it')
ok(AS.listScoped(dept).some((a) => a.id === id), 'dept officer sees it')
ok(!AS.listScoped(dept2).some((a) => a.id === id), 'other dept does NOT see it')
ok(!AS.listScoped(reg).some((a) => a.id === id), 'office does NOT see it yet')
ok(!!trackingService.lookup({ applicationId: id, studentId: 'DEMO-0001' }), 'public tracking finds it')

console.log('\n2. Admin assignment')
ok(can(dept, AS.getById(id), 'advance'), 'dept can accept')
A.advance(dept, id, { note: 'accepted' }); console.log(' ', st(id))
const elig = officerService.eligibleFor(AS.getById(id).assignedTo); console.log('  eligible:', elig.map((o) => o.name))
A.assign(dept, id, { officerId: dept.id }); ok(AS.getById(id).assignedOfficerId === dept.id, 'assigned to dept officer')
throws(() => A.assign(dept, id, { officerId: acc.id }), 'cannot assign to office officer in dept stage')
throws(() => A.assign(dept2, id, { officerId: dept2.id }), 'other dept cannot assign')

console.log('\n3. Correction request + student reply')
A.requestCorrection(dept, id, { message: 'Upload clearer ID' }); console.log(' ', st(id))
ok(AS.getById(id).status === 'correction_requested', 'status correction')
ok(N.listByStudent(stu.id).some((n) => n.type === 'correction_required' && n.applicationId === id), 'student notified')
throws(() => A.advance(dept, id), 'cannot advance while correction pending')
A.studentReply(stu, id, { text: 'Re-uploaded' }); console.log(' ', st(id))
ok(AS.getById(id).status === 'department_review', 'back in dept review'); ok(AS.getById(id).flags.studentReplied, 'reply flag set')
ok(AS.getById(id).messages.length === 2, 'thread has 2 messages')
A.ackReply(dept, id); ok(!AS.getById(id).flags.studentReplied, 'ack clears flag')

console.log('\n4. Department verification')
throws(() => A.deptApprove(dept, id), 'cannot approve before verifying')
A.verifyAcademic(dept, id, {}); A.deptApprove(dept, id, { note: 'ok' }); console.log(' ', st(id))
ok(workflowService.current(AS.getById(id)).id === 'clearance', 'moved to clearance')
ok(AS.listScoped(acc).some((a) => a.id === id), 'accounts office sees it')

console.log('\n5. Office processing')
throws(() => A.advance(acc, id), 'clearance verification required')
A.verifyClearance(acc, id, { result: 'verified' }); A.advance(acc, id, {}); console.log(' ', st(id))
throws(() => A.assign(acc, id, { officerId: acc.id }), 'accounts office no longer owns it')
A.assign(exam, id, { officerId: exam.id }); ok(AS.getById(id).assignedOfficerId === exam.id, 'exam officer assigned')
A.setPayment(exam, id, { status: 'paid' })
throws(() => A.advance(exam, id), 'documents must be verified')
A.verifyDocuments(exam, id, { result: 'verified' }); A.advance(exam, id, {}); console.log(' ', st(id))
ok(workflowService.current(AS.getById(id)).id === 'final_approval', 'at final approval')
throws(() => A.advance(exam, id), 'office officer cannot advance past final approval')

console.log('\n6. Final approval')
throws(() => A.approve(dept, id), 'dept cannot approve final')
A.approve(sup, id, { note: 'good' }); console.log(' ', st(id))
A.setProcessing(exam, id, { status: 'in_progress' }).status
const cur = AS.getById(id); console.log('  assignedTo', cur.assignedTo)
const officeOfDocPrep = cur.assignedTo
const docOfficer = [reg, exam, acc].find((o) => o.officeId === officeOfDocPrep.id)
A.advance(docOfficer, id, { collectionNote: 'Counter 3, bring ID' }); console.log(' ', st(id))
ok(AS.getById(id).status === 'ready_for_collection', 'ready for collection')
ok(N.listByStudent(stu.id).some((n) => n.type === 'ready_for_collection' && n.applicationId === id), 'student notified ready')

console.log('\n7. Student collection')
throws(() => A.advance(docOfficer, id, {}), 'collectedBy required')
A.advance(docOfficer, id, { collectedBy: 'Self' }); console.log(' ', st(id))
ok(AS.getById(id).status === 'completed', 'completed'); ok(AS.getById(id).collection.collectedBy === 'Self', 'collection recorded')

console.log('\n8. History / visibility')
const a = AS.getById(id)
console.log('  history types:', a.history.map((h) => `${h.type}:${h.status}`).join(' | '))
console.log('  student hist:', studentHistory(a).length, ' public:', visibleHistory(a).length)
ok(!studentHistory(a).some((h) => h.internal), 'no internal in student view')
ok(trackingService.lookup({ applicationId: id, studentId: 'DEMO-0001' }).status === 'completed', 'public tracking shows completed')
console.log('  notifications:', N.listByStudent(stu.id).filter((n) => n.applicationId === id).map((n) => n.type).join(','))
console.log('  audit rows:', auditService.list().filter((r) => r.applicationId === id).length)

console.log('\n9. Persistence: reread from raw localStorage')
const raw = JSON.parse(localStorage.getItem('pust-portal:applications')); ok(raw.find((x) => x.id === id).status === 'completed', 'persisted')

console.log('\n10. Configurable workflow')
const { serviceCatalog } = await imp('services/serviceCatalog.js')
workflowService.save('testimonial', [{ id: 'submission' }, { id: 'office_processing', officeId: 'office-exam' }, { id: 'collection' }], sup)
const app2 = AS.create({ studentId: stu.id, personal: app.applicant, academic: app.academic, items: [{ serviceSlug: 'testimonial', quantity: 1 }], files: [] })
console.log('  snapshot', app2.workflow.stages.map((s) => s.id).join('>'))
A.advance(sup, app2.id, {}); console.log(' ', st(app2.id))
console.log(fails === 0 ? '\nALL CHECKS PASSED' : `\n${fails} CHECK(S) FAILED`)
process.exit(fails === 0 ? 0 : 1)
