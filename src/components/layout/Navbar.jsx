
import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { PUBLIC_NAV } from '../../constants/routes'
import { cn } from '../../utils/cn'
import { useI18n } from '../../i18n/I18nContext'

const allowedPaths = ['/', '/services', '/process', '/contact']

export default function Navbar({ items = PUBLIC_NAV }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)

  const visibleItems = items.filter((item) =>
    allowedPaths.includes(item.to)
  )

  const linkCls = ({ isActive }) =>
    cn(
      'relative block px-4 py-5 text-sm font-semibold transition-colors duration-200',
      'after:absolute after:bottom-0 after:left-4 after:right-4 after:h-[3px] after:rounded-full after:transition-all',
      isActive
        ? 'text-brand-800 after:bg-brand-700'
        : 'text-gray-600 after:bg-transparent hover:text-brand-700 hover:after:bg-brand-300'
    )

  return (
    <nav
      className="relative z-50 w-full border-y border-gray-200 bg-white shadow-sm"
      aria-label={t('Primary')}
    >
      <div className="page-container">

        {/* Desktop Navigation */}
        <div className="hidden items-center justify-center md:flex">
          <ul className="flex items-center gap-5">
            {visibleItems.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={linkCls}
                >
                  {t(item.label)}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>

        {/* Mobile Menu Button */}
        <div className="flex items-center justify-between py-2 md:hidden">
          <span className="text-sm font-semibold text-brand-800">
            {t('Navigation')}
          </span>

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="flex items-center gap-2 px-3 py-2 text-sm font-semibold text-brand-800 hover:bg-surface"
            aria-expanded={open}
            aria-controls="primary-menu"
          >
            {open ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
            {t('Menu')}
          </button>
        </div>

        {/* Mobile Navigation */}
        <div
          id="primary-menu"
          className={cn(
            'overflow-hidden transition-all duration-300 md:hidden',
            open
              ? 'max-h-80 border-t border-gray-200 py-2 opacity-100'
              : 'max-h-0 opacity-0'
          )}
        >
          <ul className="flex flex-col">
            {visibleItems.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'block border-l-4 px-4 py-3 text-sm font-semibold transition-colors',
                      isActive
                        ? 'border-brand-700 bg-brand-50 text-brand-800'
                        : 'border-transparent text-gray-600 hover:bg-gray-50 hover:text-brand-700'
                    )
                  }
                >
                  {t(item.label)}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>

      </div>
    </nav>
  )
}
