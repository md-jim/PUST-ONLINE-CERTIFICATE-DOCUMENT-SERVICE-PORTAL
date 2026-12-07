import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { isAdminRole } from '../constants/roles'
import { PATHS } from '../constants/routes'
import PlaceholderPage from '../components/ui/PlaceholderPage'

/** area: 'student' | 'admin'. roles (optional): restrict to specific roles. */
export function RequireAuth({ area, roles }) {
  const { user } = useAuth()
  const location = useLocation()
  const loginPath = area === 'admin' ? PATHS.adminLogin : PATHS.login

  if (!user) return <Navigate to={loginPath} state={{ from: location }} replace />
  const inArea = area === 'admin' ? isAdminRole(user.role) : user.role === 'student'
  if (!inArea) return <Navigate to={loginPath} replace />
  if (roles && !roles.includes(user.role))
    return <PlaceholderPage title="Access restricted" note="Your role does not have access to this module." />
  return <Outlet />
}
