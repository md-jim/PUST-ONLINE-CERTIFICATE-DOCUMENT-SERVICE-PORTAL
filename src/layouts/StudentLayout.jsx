import PortalShell from './PortalShell'
import { NotificationProvider, useNotifications } from '../context/NotificationContext'
import { PATHS, STUDENT_NAV } from '../constants/routes'
import { useI18n } from '../i18n/I18nContext'

function StudentShell() {
  const { t } = useI18n()
  const { unreadCount } = useNotifications()
  const items = STUDENT_NAV.map((i) => (i.to === PATHS.studentNotifications ? { ...i, badge: unreadCount } : i))
  return <PortalShell areaLabel={t('Student Portal')} navItems={items} homePath={PATHS.student} loginPath={PATHS.login} />
}

export default function StudentLayout() {
  return <NotificationProvider><StudentShell /></NotificationProvider>
}
