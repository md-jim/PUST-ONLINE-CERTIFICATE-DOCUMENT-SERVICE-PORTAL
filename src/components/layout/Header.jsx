
import { Link } from 'react-router-dom'
import { LogIn, ShieldCheck } from 'lucide-react'
import { APP_CONFIG } from '../../constants/config'
import { PATHS } from '../../constants/routes'
import Logo from './Logo'
import Button from '../ui/Button'
import LanguageSwitcher from '../ui/LanguageSwitcher'
import { useAuth } from '../../hooks/useAuth'
import { ROLES } from '../../constants/roles'
import { useI18n } from '../../i18n/I18nContext'

export default function Header() {
  const { t } = useI18n()
  const { user } = useAuth()

  return (
    <header>
      {/* Top Header */}
      <div className="bg-brand-900 text-xs text-brand-100">
        <div className="page-container flex items-center justify-between py-1.5">
          <a
            href={APP_CONFIG.officialSite}
            target="_blank"
            rel="noreferrer"
            className="hover:underline"
          >
            {t('Official university website')}
          </a>

          <div className="flex items-center gap-3">
            <Link
              to={PATHS.adminLogin}
              className="inline-flex items-center gap-1 whitespace-nowrap hover:underline"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {t('Admin sign in')}
            </Link>

            <LanguageSwitcher tone="dark" />
          </div>
        </div>
      </div>

      {/* Main Header */}
      <div className="border-b border-line bg-white">
        <div className="page-container flex flex-wrap items-center justify-between gap-2 py-1.5">
          <Logo />

          <div className="flex items-center gap-1.5">
            {user?.role === ROLES.STUDENT ? (
              <Button to={PATHS.student} size="sm">
                {t('My Student Portal')}
              </Button>
            ) : (
              <>
                <Button
                  to={PATHS.register}
                  variant="outline"
                  size="sm"
                >
                  {t('Register')}
                </Button>

                <Button to={PATHS.login} size="sm">
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  {t('Student sign in')}
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}
