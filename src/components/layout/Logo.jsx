
import { Link } from 'react-router-dom'
import { APP_CONFIG } from '../../constants/config'
import { useI18n } from '../../i18n/I18nContext'

export default function Logo({ inverse = false, to = '/' }) {
  const { t } = useI18n()

  return (
    <Link
      to={to}
      className="flex items-center gap-3"
      aria-label={t('{0} — home', [t(APP_CONFIG.universityName)])}
    >
      <img
        src="/pust_logo.jpg"
        alt="Pabna University of Science and Technology Logo"
        className="h-14 w-12 shrink-0 rounded-md bg-white p-1 object-contain"
      />

      <span className="leading-tight">
        <span
          className={`block text-base font-semibold sm:text-lg ${
            inverse ? 'text-white' : 'text-brand-900'
          }`}
        >
          {t(APP_CONFIG.universityName)}
        </span>

        <span
          className={`block text-xs ${
            inverse ? 'text-brand-100' : 'text-muted'
          }`}
        >
          {t(APP_CONFIG.portalName)}
        </span>
      </span>
    </Link>
  )
}
