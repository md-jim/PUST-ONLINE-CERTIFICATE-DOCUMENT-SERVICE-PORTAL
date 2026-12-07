import { useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { LogOut, Menu, X } from 'lucide-react'
import Sidebar from '../components/layout/Sidebar'
import Logo from '../components/layout/Logo'
import Button from '../components/ui/Button'
import LanguageSwitcher from '../components/ui/LanguageSwitcher'
import { useAuth } from '../hooks/useAuth'
import { ROLE_LABELS } from '../constants/roles'
import { PATHS } from '../constants/routes'
import { useI18n } from '../i18n/I18nContext'

/** Shared shell for the Student and Admin areas: sidebar + top bar + content. */
export default function PortalShell({ areaLabel, navItems, homePath, loginPath }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => { logout(); navigate(loginPath ?? PATHS.home) }

  return (
    <div className="flex min-h-screen bg-surface">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:bg-white focus:p-2">{t('Skip to content')}</a>

      {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} aria-hidden="true" />}
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 overflow-y-auto bg-brand-900 transition-transform lg:static lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="border-b border-brand-800 p-4"><Logo inverse to={homePath} /></div>
        <p className="px-5 pt-4 text-xs text-brand-300">{areaLabel}</p>
        <Sidebar items={navItems} onNavigate={() => setOpen(false)} onLogout={handleLogout} label={t('{0} navigation', [areaLabel])} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-line bg-white px-4 py-2.5">
          <button type="button" className="rounded-md p-1.5 hover:bg-brand-50 lg:hidden" onClick={() => setOpen((v) => !v)} aria-label={open ? t('Close menu') : t('Open menu')} aria-expanded={open}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <div className="ml-auto flex items-center gap-2 text-sm sm:gap-3">
            <LanguageSwitcher />
            <span className="hidden text-right leading-tight sm:block">
              <span className="block font-medium">{user?.name}</span>
              <span className="block text-xs text-muted">{t(ROLE_LABELS[user?.role])}</span>
            </span>
            <Button variant="outline" size="sm" onClick={handleLogout}><LogOut className="h-4 w-4" aria-hidden="true" />{t('Sign out')}</Button>
          </div>
        </div>
        <main id="main" className="flex-1 p-4 sm:p-6"><Outlet /></main>
      </div>
    </div>
  )
}
