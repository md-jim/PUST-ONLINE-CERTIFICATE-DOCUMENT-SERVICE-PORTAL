// Form validation: every zod schema with valid and invalid input, and every error message must have a Bangla translation.
// Run: npm run test:validation   (needs the project's dependencies, i.e. `npm install`)
import './register.mjs'
const SRC = new URL('../src/', import.meta.url).href
const imp = (p) => import(SRC + p)
const { seedMockData } = await imp('mockData/index.js')
const T = await imp('i18n/translate.js')
const A = await imp('validation/authSchema.js')
const P = await imp('validation/publicSchemas.js')
const W = await imp('validation/applicationSchemas.js')
seedMockData()
let fails = 0
const ok = (c, m) => { if (!c) { fails++; console.log('  FAIL:', m) } else console.log('  ok:', m) }
const messages = new Set()
const check = (schema, input, expectPaths, label) => {
  const r = schema.safeParse(input)
  if (expectPaths === true) return ok(r.success, `${label}: accepted`)
  const paths = r.success ? [] : r.error.issues.map((i) => i.path.join('.'))
  if (!r.success) r.error.issues.forEach((i) => messages.add(i.message))
  ok(!r.success && expectPaths.every((p) => paths.includes(p)), `${label}: rejected (${expectPaths.join(', ')})`)
}

console.log('\nStudent / staff sign-in')
check(A.studentLoginSchema, { roll: 'DEMO-0001', registration: 'REG-DEMO-0001', password: 'x' }, true, 'valid student login')
check(A.studentLoginSchema, { roll: '', registration: '', password: '' }, ['roll', 'registration', 'password'], 'empty student login')
check(A.studentLoginSchema, { roll: 'x'.repeat(31), registration: 'r', password: 'p' }, ['roll'], 'roll number too long')
check(A.loginSchema, { email: 'super@demo.test', password: 'x' }, true, 'valid staff login')
check(A.loginSchema, { email: 'not-an-email', password: '' }, ['email', 'password'], 'bad staff login')
check(A.forgotPasswordSchema, { roll: 'x'.repeat(31), registration: 'y'.repeat(41) }, ['roll', 'registration'], 'forgot-password limits')

console.log('\nRegistration + document verification')
const reg = { name: 'New Student', roll: 'R-1', registration: 'G-1', departmentId: 'dept-1', degree: 'BSc', session: '2021-22', email: 'a@b.co', mobile: '01712345678', password: 'secret1', confirmPassword: 'secret1' }
check(A.registerSchema, reg, true, 'valid registration')
check(A.registerSchema, { ...reg, name: '', departmentId: '', email: 'x', mobile: '123', password: '123', confirmPassword: '' }, ['name', 'departmentId', 'email', 'mobile', 'password', 'confirmPassword'], 'invalid registration')
check(A.registerSchema, { ...reg, confirmPassword: 'different' }, ['confirmPassword'], 'password confirmation mismatch')
check(A.verifyDocumentSchema, { applicationId: 'APP-0008' }, true, 'valid verification')
check(A.verifyDocumentSchema, { applicationId: '  ' }, ['applicationId'], 'empty verification')
check(A.contactUpdateSchema, { email: 'a@b.co', mobile: '+8801712345678' }, true, 'contact update with +88 prefix')
check(A.contactUpdateSchema, { email: 'a@b', mobile: '0171' }, ['email', 'mobile'], 'bad contact update')

console.log('\nPublic forms')
check(P.trackSchema, { applicationId: 'APP-0001', studentId: 'DEMO-0001' }, true, 'valid tracking')
check(P.trackSchema, { applicationId: '', studentId: '' }, ['applicationId', 'studentId'], 'empty tracking')
check(P.contactSchema, { name: 'Rahim', email: 'r@x.co', subject: 'Help', message: 'I need some help please.' }, true, 'valid contact form')
check(P.contactSchema, { name: 'R', email: 'x', subject: 'ab', message: 'short' }, ['name', 'email', 'subject', 'message'], 'invalid contact form')
check(P.contactSchema, { name: 'Rahim', email: 'r@x.co', subject: 'Help', message: 'x'.repeat(1001) }, ['message'], 'message too long')

console.log('\nApplication wizard')
const good = {
  personal: { fullName: 'Demo Student', roll: 'DEMO-0001', registration: 'REG-DEMO-0001', fatherName: 'Father', motherName: 'Mother', mobile: '01712345678', email: 'a@b.co' },
  academic: { facultyId: 'fac-1', departmentId: 'dept-1', degree: 'BSc', session: '2020-21', examYear: '2024', passingYear: '2025' },
  items: [{ serviceSlug: 'academic-transcript', quantity: 1 }],
  files: [{ id: 'f1', name: 'id.pdf', size: 1000, type: 'application/pdf' }],
  declaration: true,
}
check(W.fullSchema, good, true, 'complete application')
check(W.fullSchema, { ...good, personal: { ...good.personal, mobile: '999', fatherName: '' } }, ['personal.mobile', 'personal.fatherName'], 'bad personal step')
check(W.fullSchema, { ...good, academic: { ...good.academic, examYear: '2025', passingYear: '2024' } }, ['academic.passingYear'], 'passing year before exam year')
check(W.fullSchema, { ...good, academic: { ...good.academic, examYear: '1800' } }, ['academic.examYear'], 'year out of range')
check(W.fullSchema, { ...good, items: [] }, ['items'], 'no document selected')
check(W.fullSchema, { ...good, items: [{ serviceSlug: 'academic-transcript', quantity: 1 }, { serviceSlug: 'academic-transcript', quantity: 1 }] }, ['items.1'], 'same service twice')
check(W.fullSchema, { ...good, items: [{ serviceSlug: 'no-such-service', quantity: 1 }] }, ['items.0'], 'unknown service')
check(W.fullSchema, { ...good, files: [] }, ['files'], 'no supporting file')
check(W.fullSchema, { ...good, files: [{ id: 'f', name: 'virus.exe', size: 10, type: 'application/x-msdownload' }] }, ['files.0'], 'forbidden file type')
check(W.fullSchema, { ...good, files: [{ id: 'f', name: 'big.pdf', size: 999999999, type: 'application/pdf' }] }, ['files.0'], 'file too large')
check(W.fullSchema, { ...good, declaration: false }, ['declaration'], 'declaration not accepted')
ok(Object.keys(W.collectIssues({ ...good, declaration: false })).length > 0 || W.collectIssues({ ...good, declaration: false }).length > 0, 'collectIssues reports problems for the review step')

console.log('\nEvery validation message has a Bangla translation')
const untranslated = [...messages].filter((m) => !T.hasTranslation(m))
ok(untranslated.length === 0, `${messages.size} distinct messages translated${untranslated.length ? ' — missing: ' + untranslated.join(' | ') : ''}`)

console.log(fails === 0 ? '\nALL VALIDATION CHECKS PASSED' : `\n${fails} VALIDATION CHECK(S) FAILED`)
process.exit(fails === 0 ? 0 : 1)
