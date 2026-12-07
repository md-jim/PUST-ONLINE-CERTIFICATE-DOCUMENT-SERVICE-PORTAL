// Navigation: every menu / sidebar entry and every PATHS entry is routed, and each role only sees what it may open.
// Run: npm run test:routes
import './register.mjs'
import { readFileSync } from 'node:fs'
const SRC = new URL('../src/', import.meta.url).href
const R = await import(SRC + 'constants/routes.js')
const router = readFileSync(new URL('../src/router/index.jsx', import.meta.url), 'utf8')
let fails = 0
const ok = (c, m) => { if (!c) { fails++; console.log('  FAIL:', m) } else console.log('  ok:', m) }

console.log('\nEvery path has a route')
// Student routes are nested + relative (path="apply"); the home page is the index route; everything else uses PATHS.<key>.
const isRouted = ([key, p]) => router.includes(`PATHS.${key}`) || (p.startsWith('/student/') && router.includes(`path="${p.split('/').pop()}"`)) || (p === '/' && router.includes('<HomePage'))
const unrouted = Object.entries(R.PATHS).filter((e) => !['student', 'admin'].includes(e[0]) && !isRouted(e))
ok(unrouted.length === 0, `${Object.keys(R.PATHS).length} PATHS entries have a route${unrouted.length ? ' — missing: ' + unrouted.map((x) => x[0]).join(', ') : ''}`)
ok(/path="\*"/.test(router), 'unknown URLs show the "Page not found" page')

console.log('\nNavigation menus')
const navs = { public: R.PUBLIC_NAV, student: R.STUDENT_NAV, admin: R.ADMIN_NAV }
for (const [name, items] of Object.entries(navs)) {
  const known = new Set(Object.values(R.PATHS))
  const linked = items.filter((i) => i.to) // (Logout is an action, not a link)
  ok(linked.every((i) => known.has(i.to)) && items.every((i) => i.to || i.action), `${name} menu: all ${items.length} entries are a known path or an action`)
  ok(new Set(linked.map((i) => i.to)).size === linked.length, `${name} menu: no duplicate entries`)
}

console.log('\nRole access (sidebar entries = guarded routes)')
const by = (role) => R.ADMIN_NAV.filter((i) => i.roles.includes(role)).map((i) => i.labelByRole?.[role] ?? i.label)
const sup = by('super_admin'), dep = by('department_officer'), off = by('office_officer')
ok(['Student Management', 'Officer Management', 'Workflow Management', 'Notice Management', 'Audit Logs', 'Settings', 'Document Services'].every((l) => sup.includes(l)), 'Super Admin sees every management module')
ok(!['Officer Management', 'Workflow Management', 'Notice Management', 'Audit Logs', 'Settings', 'Document Services', 'Payment Management'].some((l) => dep.includes(l)), 'Department Officer sees no management / payment modules')
ok(dep.includes('Student Management') && dep.includes('Department Applications'), 'Department Officer sees own-department students and applications')
ok(off.includes('Payment Management') && off.includes('Office Tasks') && !off.includes('Student Management'), 'Office Officer sees tasks + payments, not student management')
ok(R.ADMIN_NAV.every((i) => i.roles.every((r) => ['super_admin', 'department_officer', 'office_officer'].includes(r))), 'students can never open an admin route')
ok(R.ADMIN_NAV.some((i) => i.to === R.PATHS.adminNotifications && i.roles.length === 3), 'every staff role has Notifications')

console.log(fails === 0 ? '\nALL ROUTE CHECKS PASSED' : `\n${fails} ROUTE CHECK(S) FAILED`)
process.exit(fails === 0 ? 0 : 1)
