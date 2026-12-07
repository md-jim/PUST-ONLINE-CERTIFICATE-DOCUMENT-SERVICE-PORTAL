import { NavLink } from 'react-router-dom'
import {
  BarChart3, Bell, Building2, Circle, Clock, FilePlus2, FileText, FolderOpen, GitBranch, GraduationCap, LayoutDashboard, LifeBuoy,
  ListChecks, LogOut, Megaphone, MessageSquare, Receipt, ScrollText, Search, Settings, ShieldCheck, UserRound, Users,
} from 'lucide-react'
import { cn } from '../../utils/cn'
import { useI18n } from '../../i18n/I18nContext'

const ICONS = {
  BarChart3, Bell, Building2, Clock, FilePlus2, FileText, FolderOpen, GitBranch, GraduationCap, LayoutDashboard, LifeBuoy,
  ListChecks, LogOut, Megaphone, MessageSquare, Receipt, ScrollText, Search, Settings, ShieldCheck, UserRound, Users,
}

const itemCls = 'flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium transition-colors'

/** items: { to?, label, icon, end?, badge?, action? }. `action: 'logout'` renders a button. */
export default function Sidebar({ items, onNavigate, onLogout, label = 'Sidebar' }) {
  const { t, n } = useI18n()
  return (
    <nav aria-label={t(label)} className="py-3">
      <ul className="space-y-0.5 px-2">
        {items.map(({ to, label: text, icon, end, badge, action }) => {
          const Icon = ICONS[icon] ?? Circle
          const content = (
            <>
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="flex-1">{t(text)}</span>
              {badge > 0 && <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-brand-800" aria-label={t('{0} unread', [badge])}>{n(badge)}</span>}
            </>
          )
          if (action === 'logout') {
            return (
              <li key="logout" className="mt-2 border-t border-brand-800 pt-2">
                <button type="button" onClick={() => { onNavigate?.(); onLogout?.() }} className={cn(itemCls, 'text-brand-100 hover:bg-brand-800')}>{content}</button>
              </li>
            )
          }
          return (
            <li key={to}>
              <NavLink to={to} end={end} onClick={onNavigate}
                className={({ isActive }) => cn(itemCls, isActive ? 'bg-brand-700 text-white' : 'text-brand-100 hover:bg-brand-800')}>
                {content}
              </NavLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
