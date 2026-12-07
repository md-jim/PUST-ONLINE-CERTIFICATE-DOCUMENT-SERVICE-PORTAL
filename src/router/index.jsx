import { Route, Routes } from 'react-router-dom'
import PublicLayout from '../layouts/PublicLayout'
import StudentLayout from '../layouts/StudentLayout'
import AdminLayout from '../layouts/AdminLayout'
import PlaceholderPage from '../components/ui/PlaceholderPage'
import { RequireAuth } from './guards'
import { publicPlaceholders } from './placeholderRoutes'
import { PATHS, rolesFor } from '../constants/routes'

import HomePage from '../pages/public/HomePage'
import StudentLoginPage from '../pages/public/StudentLoginPage'
import AdminLoginPage from '../pages/public/AdminLoginPage'
import ForgotPasswordPage from '../pages/public/ForgotPasswordPage'
import NotFoundPage from '../pages/public/NotFoundPage'
import AboutPage from '../pages/public/AboutPage'
import ServicesPage from '../pages/public/ServicesPage'
import ServiceDetailPage from '../pages/public/ServiceDetailPage'
import GuidelinesPage from '../pages/public/GuidelinesPage'
import ProcessPage from '../pages/public/ProcessPage'
import NoticesPage from '../pages/public/NoticesPage'
import FaqPage from '../pages/public/FaqPage'
import ContactPage from '../pages/public/ContactPage'
import TrackPage from '../pages/public/TrackPage'
import RegisterPage from '../pages/public/RegisterPage'
import VerifyDocumentPage from '../pages/public/VerifyDocumentPage'
import StudentDashboard from '../pages/student/StudentDashboard'
import ApplyPage from '../pages/student/ApplyPage'
import MyApplicationsPage from '../pages/student/MyApplicationsPage'
import ApplicationDetailPage from '../pages/student/ApplicationDetailPage'
import TrackApplicationPage from '../pages/student/TrackApplicationPage'
import NotificationsPage from '../pages/student/NotificationsPage'
import ProfilePage from '../pages/student/ProfilePage'
import HelpPage from '../pages/student/HelpPage'
import AdminDashboard from '../pages/admin/AdminDashboard'
import ApplicationsListPage from '../pages/admin/ApplicationsListPage'
import ApplicationReviewPage from '../pages/admin/ApplicationReviewPage'
import AdminNotificationsPage from '../pages/admin/AdminNotificationsPage'
import DocumentServicesPage from '../pages/admin/DocumentServicesPage'
import WorkflowPage from '../pages/admin/WorkflowPage'
import StudentsPage from '../pages/admin/StudentsPage'
import StudentProfilePage from '../pages/admin/StudentProfilePage'
import DepartmentsPage from '../pages/admin/DepartmentsPage'
import OfficersPage from '../pages/admin/OfficersPage'
import PaymentsPage from '../pages/admin/PaymentsPage'
import NoticesAdminPage from '../pages/admin/NoticesAdminPage'
import ReportsPage from '../pages/admin/ReportsPage'
import AuditLogsPage from '../pages/admin/AuditLogsPage'
import SettingsPage from '../pages/admin/SettingsPage'

// [absolute path, element, path whose nav entry defines the allowed roles]
const ADMIN_PAGES = [
  [PATHS.adminApplications, <ApplicationsListPage key="all" mode="all" />],
  [PATHS.adminNew, <ApplicationsListPage key="new" mode="new" />, PATHS.adminApplications],
  [PATHS.adminPending, <ApplicationsListPage key="pending" mode="pending" />, PATHS.adminApplications],
  [`${PATHS.adminApplications}/:id`, <ApplicationReviewPage />, PATHS.adminApplications],
  [PATHS.adminNotifications, <AdminNotificationsPage />],
  [PATHS.adminServices, <DocumentServicesPage />],
  [PATHS.adminStudents, <StudentsPage />],
  [`${PATHS.adminStudents}/:id`, <StudentProfilePage />, PATHS.adminStudents],
  [PATHS.adminDepartments, <DepartmentsPage />],
  [PATHS.adminOfficers, <OfficersPage />],
  [PATHS.adminWorkflows, <WorkflowPage />],
  [PATHS.adminPayments, <PaymentsPage />],
  [PATHS.adminNotices, <NoticesAdminPage />],
  [PATHS.adminReports, <ReportsPage />],
  [PATHS.adminAudit, <AuditLogsPage />],
  [PATHS.adminSettings, <SettingsPage />],
]

const rel = (p, base) => p.replace(base, '').replace(/^\//, '')

export default function AppRoutes() {
  return (
    <Routes>
      {/* Public website */}
      <Route element={<PublicLayout />}>
        <Route index element={<HomePage />} />
        <Route path={PATHS.about} element={<AboutPage />} />
        <Route path={PATHS.services} element={<ServicesPage />} />
        <Route path={`${PATHS.services}/:slug`} element={<ServiceDetailPage />} />
        <Route path={PATHS.guide} element={<GuidelinesPage />} />
        <Route path={PATHS.process} element={<ProcessPage />} />
        <Route path={PATHS.notices} element={<NoticesPage />} />
        <Route path={PATHS.faq} element={<FaqPage />} />
        <Route path={PATHS.contact} element={<ContactPage />} />
        <Route path={PATHS.track} element={<TrackPage />} />
        <Route path={PATHS.register} element={<RegisterPage />} />
        <Route path={PATHS.verify} element={<VerifyDocumentPage />} />
        <Route path={PATHS.login} element={<StudentLoginPage />} />
        <Route path={PATHS.forgotPassword} element={<ForgotPasswordPage />} />
        {publicPlaceholders.map(({ path, ...p }) => <Route key={path} path={path} element={<PlaceholderPage {...p} />} />)}
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      {/* Administration login (standalone, outside the admin shell) */}
      <Route element={<PublicLayout />}>
        <Route path={PATHS.adminLogin} element={<AdminLoginPage />} />
      </Route>

      {/* Student portal */}
      <Route element={<RequireAuth area="student" />}>
        <Route path={PATHS.student} element={<StudentLayout />}>
          <Route index element={<StudentDashboard />} />
          <Route path="apply" element={<ApplyPage />} />
          <Route path="applications" element={<MyApplicationsPage />} />
          <Route path="applications/:id" element={<ApplicationDetailPage />} />
          <Route path="track" element={<TrackApplicationPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="help" element={<HelpPage />} />
        </Route>
      </Route>

      {/* Administration portal */}
      <Route element={<RequireAuth area="admin" />}>
        <Route path={PATHS.admin} element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          {ADMIN_PAGES.map(([path, element, roleKey]) => (
            <Route key={path} element={<RequireAuth area="admin" roles={rolesFor(roleKey ?? path)} />}>
              <Route path={rel(path, PATHS.admin)} element={element} />
            </Route>
          ))}
        </Route>
      </Route>
    </Routes>
  )
}
