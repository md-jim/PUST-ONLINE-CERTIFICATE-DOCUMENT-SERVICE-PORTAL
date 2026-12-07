// Language layer check. Run: npm run test:i18n
import './register.mjs'
const SRC = new URL('../src/', import.meta.url).href
const imp = (p) => import(SRC + p)
const { seedMockData } = await imp('mockData/index.js')
const T = await imp('i18n/translate.js')
const { applicationService: AS } = await imp('services/applicationService.js')
const { applicationActions: A } = await imp('services/applicationActions.js')
const { authService } = await imp('services/authService.js')
const { studentService } = await imp('services/studentService.js')
const { verificationService } = await imp('services/verificationService.js')
const { notificationService: N } = await imp('services/notificationService.js')
const { formatDate } = await imp('utils/format.js')
const { storage } = await imp('utils/storage.js')
seedMockData()
let fails = 0
const ok = (c, m) => { if (!c) { fails++; console.log('  FAIL:', m) } else console.log('  ok:', m) }

console.log('\nDictionary integrity')
const dict = T.dictionaryFor('bn'); const keys = Object.keys(dict)
const ph = (s) => [...s.matchAll(/\{(\d+)\}/g)].map((m) => m[1]).sort().join(',')
// Bangla may drop an English plural-suffix placeholder (e.g. "application{1}"), but never invent one.
const badPh = keys.filter((k) => { const a = new Set(ph(k).split(',').filter(Boolean)); return ph(dict[k]).split(',').filter(Boolean).some((x) => !a.has(x)) })
ok(keys.length > 1200, `${keys.length} Bangla entries`)
ok(badPh.length === 0, `no entry uses a placeholder its English source lacks${badPh.length ? ': ' + badPh.slice(0, 5).join(' | ') : ''}`)
ok(keys.every((k) => typeof dict[k] === 'string' && dict[k].trim() !== ''), 'no empty translations')
const sameAsKey = keys.filter((k) => dict[k] === k && /[A-Za-z]{4,}/.test(k) && !/^[A-Z0-9 .{}\-—:/\[\]()]+$/.test(k) && !/@|demo/i.test(k))
ok(sameAsKey.length === 0, `no entry left untranslated${sameAsKey.length ? ': ' + sameAsKey.slice(0, 5).join(' | ') : ''}`)

console.log('\nTranslating')
ok(T.trIn('bn', 'Sign in') === 'লগইন করুন', 'exact entry')
ok(T.trIn('bn', 'Delete “{0}” permanently?', ['X']) === '“X” স্থায়ীভাবে মুছবেন?', 'placeholders are filled')
ok(T.trIn('bn', 'Some text nobody translated') === 'Some text nobody translated', 'unknown text falls back to English')
ok(T.trIn('en', 'Sign in') === 'Sign in', 'English is the source text')
ok(/অনুমোদিত/.test(T.trIn('bn', 'Approved by the department. Moved to: Required Clearance')) && /ক্লিয়ারেন্স/.test(T.trIn('bn', 'Approved by the department. Moved to: Required Clearance')), 'stored history text (pattern + nested labels)')
ok(T.trIn('bn', 'Payment status: pending → paid').includes('পরিশোধিত'), 'stored audit text')
ok(T.trIn('bn', 'Computed live from 5 applications in your scope.').includes('৫') || T.trIn('bn', 'Computed live from 5 applications in your scope.').includes('5'), 'counts inside sentences')

console.log('\nPreference is saved in LocalStorage')
T.setLanguage('bn'); ok(storage.get('language') === 'bn', 'Bangla saved'); ok(T.getLanguage() === 'bn', 'active language is Bangla')
T.setLanguage('xx'); ok(T.getLanguage() === 'bn', 'unknown language codes are ignored')
let heard = null; const off = T.subscribeLanguage((l) => { heard = l }); T.setLanguage('en'); ok(heard === 'en' && storage.get('language') === 'en', 'listeners notified and English saved'); off()
T.setLanguage('bn')

console.log('\nServices speak the active language')
const sup = await authService.loginStaff({ email: 'super@demo.test', password: 'demo1234' })
const dept = await authService.loginStaff({ email: 'dept@demo.test', password: 'demo1234' })
try { A.approve(dept, 'APP-0001', {}); ok(false, 'should throw') } catch (e) { ok(/অনুমতি/.test(e.message), 'permission error in Bangla: ' + e.message) }
try { A.requestCorrection(sup, 'APP-0001', { message: '' }); ok(false, 'should throw') } catch (e) { ok(/আবশ্যক/.test(e.message), 'validation error in Bangla: ' + e.message) }
T.setLanguage('en')
try { A.requestCorrection(sup, 'APP-0001', { message: '' }) } catch (e) { ok(/required/.test(e.message), 'same error in English: ' + e.message) }
const stu = await authService.loginStudent({ roll: 'DEMO-0001', registration: 'REG-DEMO-0001', password: 'demo1234' })
A.requestCorrection(sup, 'APP-0001', { message: 'Please upload a clearer ID.' })
const note = N.listByStudent(stu.id).find((n) => n.applicationId === 'APP-0001' && n.type === 'correction_required')
ok(!!note && /correction|Correction/.test(note.title), 'notification is stored in English (source text)')
ok(/সংশোধন/.test(T.trIn('bn', note.title)), 'and shown in Bangla when the student uses Bangla: ' + T.trIn('bn', note.title))
T.setLanguage('bn'); ok(/[০-৯]/.test(formatDate('2026-11-05T10:00:00Z')), 'dates use Bangla numerals: ' + formatDate('2026-11-05T10:00:00Z')); T.setLanguage('en')
ok(!/[০-৯]/.test(formatDate('2026-11-05T10:00:00Z')), 'dates stay Latin in English')

console.log('\nStudent registration + document verification')
const reg = studentService.register({ name: 'New Student', roll: 'R-NEW', registration: 'G-NEW', departmentId: 'dept-1', degree: 'BSc', session: '2021-22', email: 'new@x.co', mobile: '01712345678', password: 'secret1' })
ok(!!reg.id && !('password' in reg), 'account created without exposing the password')
const logged = await authService.loginStudent({ roll: 'R-NEW', registration: 'G-NEW', password: 'secret1' })
ok(logged.role === 'student', 'new student can sign in')
try { studentService.register({ name: 'Dup', roll: 'R-NEW', registration: 'G-OTHER', departmentId: 'dept-1', degree: 'BSc', session: 's', email: 'd@x.co', mobile: '01712345678', password: 'secret1' }); ok(false, 'dup should throw') } catch { ok(true, 'duplicate roll number refused') }
try { studentService.save({ name: 'x' }, stu); ok(false, 'should throw') } catch { ok(true, 'students still cannot manage students') }
const v = verificationService.verify('app-0008')
ok(v && v.holder.includes('•••') && !JSON.stringify(v).includes('DEMO-0001'), 'completed application verifies, name is masked, no roll number leaked')
ok(verificationService.verify('APP-0001') === null && verificationService.verify('APP-9999') === null, 'not-completed and unknown references look the same')
ok(verificationService.verify('') === undefined, 'empty input searches nothing')

console.log(fails === 0 ? '\nALL I18N CHECKS PASSED' : `\n${fails} I18N CHECK(S) FAILED`)
process.exit(fails === 0 ? 0 : 1)
