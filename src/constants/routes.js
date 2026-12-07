import { ROLES } from './roles'

export const PATHS = {
  home: '/',
  about: '/about',
  services: '/services',
  process: '/process',
  guide: '/guide',
  track: '/track',
  verify: '/verify',
  notices: '/notices',
  faq: '/faq',
  contact: '/contact',
  login: '/login',
  register: '/register',
  forgotPassword: '/forgot-password',

  student: '/student',
  studentApply: '/student/apply',
  studentApplications: '/student/applications',
  studentTrack: '/student/track',
  studentNotifications: '/student/notifications',
  studentProfile: '/student/profile',
  studentHelp: '/student/help',

  admin: '/admin',
  adminLogin: '/admin/login',
  adminApplications: '/admin/applications',
  adminNew: '/admin/applications/new',
  adminPending: '/admin/applications/pending',
  adminNotifications: '/admin/notifications',
  adminServices: '/admin/services',
  adminStudents: '/admin/students',
  adminDepartments: '/admin/departments',
  adminOfficers: '/admin/officers',
  adminWorkflows: '/admin/workflows',
  adminPayments: '/admin/payments',
  adminNotices: '/admin/notices',
  adminReports: '/admin/reports',
  adminAudit: '/admin/audit-logs',
  adminSettings: '/admin/settings',
}

export const servicePath = (slug) => `/services/${slug}`
export const applyPath = (slug) => `${PATHS.studentApply}?service=${slug}`
export const adminApplicationPath = (id) => `${PATHS.adminApplications}/${id}`
export const adminStudentPath = (id) => `${PATHS.adminStudents}/${id}`

export const PUBLIC_NAV = [
  { to: PATHS.home, label: 'Home', end: true },
  { to: PATHS.about, label: 'About Portal' },
  { to: PATHS.services, label: 'Services' },
  { to: PATHS.guide, label: 'Guidelines' },
  { to: PATHS.process, label: 'Process' },
  { to: PATHS.notices, label: 'Notices' },
  { to: PATHS.faq, label: 'FAQ' },
  { to: PATHS.contact, label: 'Contact' },
  { to: PATHS.track, label: 'Track Application' },
]

// Sidebar items. `icon` is a lucide-react icon name resolved in Sidebar.
export const STUDENT_NAV = [
  { to: PATHS.student, label: 'Dashboard', icon: 'LayoutDashboard', end: true },
  { to: PATHS.studentApply, label: 'Apply for Document', icon: 'FilePlus2' },
  { to: PATHS.studentApplications, label: 'My Applications', icon: 'ListChecks' },
  { to: PATHS.studentTrack, label: 'Track Application', icon: 'Search' },
  { to: PATHS.studentNotifications, label: 'Notifications', icon: 'Bell' },
  { to: PATHS.studentProfile, label: 'My Profile', icon: 'UserRound' },
  { to: PATHS.studentHelp, label: 'Help & Support', icon: 'LifeBuoy' },
  { label: 'Logout', icon: 'LogOut', action: 'logout' },
]

const { SUPER_ADMIN: SUPER, DEPARTMENT_OFFICER: DEPT, OFFICE_OFFICER: OFFICE } = ROLES
const ALL = [SUPER, DEPT, OFFICE]

/** Admin sidebar + route access (single source). `labelByRole` renames an item for specific roles. */
export const ADMIN_NAV = [
  { to: PATHS.admin, label: 'Dashboard', icon: 'LayoutDashboard', end: true, roles: ALL },
  { to: PATHS.adminApplications, label: 'All Applications', labelByRole: { [DEPT]: 'Department Applications', [OFFICE]: 'Office Tasks' }, icon: 'ListChecks', end: true, roles: ALL },
  { to: PATHS.adminNew, label: 'New Applications', icon: 'FilePlus2', roles: ALL },
  { to: PATHS.adminPending, label: 'Pending Applications', icon: 'Clock', roles: ALL },
  { to: PATHS.adminNotifications, label: 'Notifications', icon: 'Bell', roles: ALL },
  { to: PATHS.adminServices, label: 'Document Services', icon: 'FileText', roles: [SUPER] },
  { to: PATHS.adminStudents, label: 'Student Management', icon: 'GraduationCap', roles: [SUPER, DEPT] },
  { to: PATHS.adminDepartments, label: 'Department Management', icon: 'Building2', roles: [SUPER] },
  { to: PATHS.adminOfficers, label: 'Officer Management', icon: 'Users', roles: [SUPER] },
  { to: PATHS.adminWorkflows, label: 'Workflow Management', icon: 'GitBranch', roles: [SUPER] },
  { to: PATHS.adminPayments, label: 'Payment Management', icon: 'Receipt', roles: [SUPER, OFFICE] },
  { to: PATHS.adminNotices, label: 'Notice Management', icon: 'Megaphone', roles: [SUPER] },
  { to: PATHS.adminReports, label: 'Reports & Analytics', icon: 'BarChart3', roles: ALL },
  { to: PATHS.adminAudit, label: 'Audit Logs', icon: 'ScrollText', roles: [SUPER] },
  { to: PATHS.adminSettings, label: 'Settings', icon: 'Settings', roles: [SUPER] },
  { label: 'Logout', icon: 'LogOut', action: 'logout', roles: ALL },
]
export const rolesFor = (path) => ADMIN_NAV.find((n) => n.to === path)?.roles ?? ALL
