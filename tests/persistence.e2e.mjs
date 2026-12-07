// Notifications + LocalStorage persistence. Phase A acts, then the process ends (like closing the tab); phase B starts fresh
// from the saved LocalStorage (like a page refresh) and must find everything intact. Run: npm run test:persistence
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const phase = process.argv[2]
if (!phase) {
  const dir = mkdtempSync(path.join(tmpdir(), 'pust-ls-'))
  const env = { ...process.env, LS_FILE: path.join(dir, 'localStorage.json') }
  let code = 0
  for (const p of ['A', 'B']) {
    console.log(p === 'A' ? '\n=== Session 1 (before refresh) ===' : '\n=== Session 2 (after refresh: fresh process, saved LocalStorage) ===')
    const r = spawnSync(process.execPath, ['--no-warnings', fileURLToPath(import.meta.url), p], { env, stdio: 'inherit' })
    code ||= r.status
  }
  rmSync(dir, { recursive: true, force: true })
  process.exit(code)
}

await import('./register.mjs')
const SRC = new URL('../src/', import.meta.url).href
const imp = (p) => import(SRC + p)
const { seedMockData } = await imp('mockData/index.js')
const { repairStoredData, repairApplication } = await imp('services/dataMigration.js')
const { applicationService: AS } = await imp('services/applicationService.js')
const { applicationActions: A } = await imp('services/applicationActions.js')
const { authService } = await imp('services/authService.js')
const { notificationService: N } = await imp('services/notificationService.js')
const { submissionService } = await imp('services/submissionService.js')
const { settingsService } = await imp('services/settingsService.js')
const T = await imp('i18n/translate.js')
const { storage } = await imp('utils/storage.js')
let fails = 0
const ok = (c, m) => { if (!c) { fails++; console.log('  FAIL:', m) } else console.log('  ok:', m) }
const throws = (fn, m) => { try { fn(); fails++; console.log('  FAIL (no throw):', m) } catch (e) { console.log('  ok (blocked):', m) } }
const login = (e) => authService.loginStaff({ email: e, password: 'demo1234' })
const orgs = () => ({ departments: storage.get('departments'), offices: storage.get('offices') })

if (phase === 'A') {
  seedMockData(); repairStoredData() // exactly what main.jsx does on start
  const stu = await authService.loginStudent({ roll: 'DEMO-0001', registration: 'REG-DEMO-0001', password: 'demo1234' })
  const dept = await login('dept@demo.test'), sup = await login('super@demo.test'), acc = await login('accounts@demo.test')
  const prof = storage.get('users').find((u) => u.id === stu.id)

  console.log('\nSeed data is internally consistent')
  const { STAGE_STATUS } = await imp('constants/workflow.js')
  const bound = ['submitted', 'department_review', 'office_review', 'final_approval', 'approved', 'ready_for_collection']
  ok(AS.list().every((a) => !bound.includes(a.status) || STAGE_STATUS[a.workflow.stages[a.workflow.index].id] === a.status), 'every application status matches its workflow stage')
  const legacy = JSON.parse(JSON.stringify(AS.getById('APP-0015'))); legacy.status = 'approved'; delete legacy.collection; legacy.workflow.index = 0
  const fixed = repairApplication(legacy, orgs())
  ok(fixed.status === 'ready_for_collection' && fixed.collection?.status === 'ready', 'a legacy stored application is repaired on start')
  ok(JSON.stringify(repairApplication(fixed, orgs())) === JSON.stringify(fixed), 'repair is idempotent')

  console.log('\nSubmission (real zod validation) notifies the department')
  const app = await submissionService.submit(stu.id, {
    personal: { fullName: prof.name, roll: prof.roll, registration: prof.registration, fatherName: 'Father', motherName: 'Mother', mobile: '01712345678', email: 'a@b.co' },
    academic: { facultyId: 'fac-1', departmentId: prof.departmentId, degree: prof.degree, session: prof.session, examYear: '2024', passingYear: '2025' },
    items: [{ serviceSlug: 'academic-transcript', quantity: 2 }], files: [{ id: 'f1', name: 'id.pdf', size: 1000, type: 'application/pdf' }], declaration: true })
  const id = app.id
  ok(N.listByStudent(stu.id).some((n) => n.applicationId === id && n.type === 'submitted'), 'student gets a submission notification')
  ok(N.listByStaff(dept.id).some((n) => n.applicationId === id && n.type === 'new_application'), 'department officer is notified of the new application')
  ok(!N.listByStaff((await login('dept2@demo.test')).id).some((n) => n.applicationId === id), 'another department is not notified')
  await submissionService.submit(stu.id, { personal: {}, academic: {}, items: [], files: [], declaration: false }).then(() => ok(false, 'invalid accepted'), () => ok(true, 'invalid submission is rejected'))

  console.log('\nAssignment, correction request, student reply with attachment')
  A.advance(dept, id, {}); A.assign(sup, id, { officerId: dept.id })
  ok(N.listByStaff(dept.id).some((n) => n.type === 'assigned' && n.applicationId === id), 'officer notified of assignment')
  A.requestCorrection(dept, id, { message: 'Need a clearer ID' })
  ok(N.listByStudent(stu.id).some((n) => n.type === 'correction_required' && n.applicationId === id), 'student notified of the correction request')
  throws(() => A.studentReply(stu, id, { text: 'x', files: [{ name: 'x.exe', size: 5, type: 'application/x-msdownload' }] }), 'forbidden attachment refused')
  A.studentReply(stu, id, { text: 'Re-uploaded', files: [{ id: 'f2', name: 'clear-id.jpg', size: 2000, type: 'image/jpeg' }] })
  const r = AS.getById(id)
  ok(r.status === 'department_review' && r.files.length === 2 && r.messages.length === 2, 'reply returns it to review; file + message stored')
  ok(N.listByStaff(dept.id).some((n) => n.type === 'student_reply' && n.applicationId === id), 'assigned officer alerted to the reply')

  console.log('\nHand-off alert, read state, language preference, a setting')
  A.verifyAcademic(dept, id, {}); A.deptApprove(dept, id, {})
  ok(N.listByStaff(acc.id).some((n) => n.type === 'new_task' && n.applicationId === id), 'accounts office alerted when it reaches clearance')
  N.markAllReadStaff(acc.id); N.markRead(stu.id, N.listByStudent(stu.id)[0].id)
  T.setLanguage('bn')
  settingsService.save({ ...settingsService.get(), files: { maxSizeMB: 3, maxFiles: 8 } }, sup)
  storage.set('__id', id)
}

if (phase === 'B') {
  const before = AS.list().length
  seedMockData(); repairStoredData() // what main.jsx does on every page load: must NOT reseed or lose data
  const id = storage.get('__id'); const a = AS.getById(id)
  const acc = await login('accounts@demo.test')
  ok(before === 16 && AS.list().length === before, `no data lost or reseeded (${before} applications)`)
  ok(a && a.status === 'office_review' && a.workflow.stages[a.workflow.index].id === 'clearance', `${id} is still at clearance`)
  ok(a.messages.length === 2 && a.files.length === 2 && a.history.length >= 5, 'messages, files and status history persisted')
  ok(N.listByStaff(acc.id).length > 0 && N.listByStaff(acc.id).every((n) => n.read), 'notification read-state persisted')
  ok(T.getLanguage() === 'bn', 'language preference persisted')
  ok(settingsService.get().files.maxSizeMB === 3 && settingsService.get().files.maxFiles === 8, 'settings persisted')

  console.log('\nThe workflow can be finished after the refresh')
  const exam = await login('exam@demo.test'), sup = await login('super@demo.test')
  A.verifyClearance(acc, id, { result: 'verified' }); A.advance(acc, id, {})
  A.verifyDocuments(exam, id, { result: 'verified' }); A.advance(exam, id, {}); A.approve(sup, id, {})
  A.advance(exam, id, { collectionNote: 'Counter 2, 10am–1pm' })
  const stu = await authService.loginStudent({ roll: 'DEMO-0001', registration: 'REG-DEMO-0001', password: 'demo1234' })
  ok(AS.getById(id).status === 'ready_for_collection', 'ready for collection')
  ok(N.listByStudent(stu.id).some((n) => n.type === 'ready_for_collection' && n.applicationId === id), 'student notified it is ready')
  A.advance(exam, id, { collectedBy: 'Self (ID checked)' })
  ok(AS.getById(id).status === 'completed' && AS.getById(id).collection.collectedBy.startsWith('Self'), 'completed with collection recorded')
  ok(JSON.parse(localStorage.getItem('pust-portal:applications')).find((x) => x.id === id).status === 'completed', 'final state is in LocalStorage')

  console.log('\nSettings → Reset demo data')
  const { resetDemoData } = await imp('mockData/index.js')
  resetDemoData()
  ok(AS.list().length === 15 && !AS.getById(id), 'every change is erased and the original 15 demo applications are back')
  ok(storage.get('settings') === null, 'settings are back to defaults')
  ok(T.getLanguage() === 'bn' && storage.get('language') === 'bn', 'the language preference is kept')
}

console.log(fails === 0 ? '\nALL PERSISTENCE CHECKS PASSED' : `\n${fails} PERSISTENCE CHECK(S) FAILED`)
process.exit(fails === 0 ? 0 : 1)
