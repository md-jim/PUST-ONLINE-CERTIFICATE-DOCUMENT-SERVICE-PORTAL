import PortalShell from './PortalShell'
import { useAuth } from '../hooks/useAuth'
import { useStaffNotifications } from '../hooks/useStaffNotifications'
import { ADMIN_NAV, PATHS } from '../constants/routes'
import { useI18n } from '../i18n/I18nContext'

export default function AdminLayout() {
  const { t } = useI18n()
  const { user } = useAuth()
  const { unreadCount } = useStaffNotifications(user)
  const items = ADMIN_NAV.filter((i) => i.roles.includes(user?.role))
    .map((i) => ({ ...i, label: i.labelByRole?.[user.role] ?? i.label, badge: i.to === PATHS.adminNotifications ? unreadCount : undefined }))
  return <PortalShell areaLabel={t('Administration')} navItems={items} homePath={PATHS.admin} loginPath={PATHS.adminLogin} />
}
