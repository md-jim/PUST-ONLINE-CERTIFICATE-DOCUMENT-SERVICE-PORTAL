
import { Outlet, useLocation } from 'react-router-dom'
import Header from '../components/layout/Header'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import { PATHS } from '../constants/routes'
import { useI18n } from '../i18n/I18nContext'

export default function PublicLayout() {
  const { t } = useI18n()
  const { pathname } = useLocation()
  const isHomePage = pathname === PATHS.home

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:bg-white focus:p-2"
      >
        {t('Skip to content')}
      </a>

      <Header />

      {/* Other public pages show Navbar below Header */}
      {!isHomePage && <Navbar />}

      <main
        id="main"
        className={`page-container flex-1 ${
          isHomePage ? 'py-0' : 'py-10'
        }`}
      >
        <Outlet />
      </main>

      <Footer />
    </div>
  )
}
