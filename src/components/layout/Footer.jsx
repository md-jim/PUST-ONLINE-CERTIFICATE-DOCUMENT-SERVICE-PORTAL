import { Link } from 'react-router-dom'
import { APP_CONFIG } from '../../constants/config'
import { PATHS } from '../../constants/routes'
import { settingsService } from '../../services/settingsService'
import { useLiveData } from '../../hooks/useLiveData'
import { useI18n } from '../../i18n/I18nContext'

export default function Footer() {
  const { t } = useI18n()
  const contact = useLiveData(() => settingsService.get().contact)
  return (
    <footer className="mt-16 bg-brand-900 text-sm text-brand-100">
      <div className="page-container grid gap-8 py-10 md:grid-cols-3">
        <div>
          <h2 className="mb-2 text-base !text-white">{t(APP_CONFIG.universityName)}</h2>
          <p>{t(APP_CONFIG.portalName)}</p>
        </div>
        <div>
          <h2 className="mb-2 text-base !text-white">{t('Quick links')}</h2>
          <ul className="space-y-1">
            <li><Link className="hover:underline" to={PATHS.guide}>{t('Application Guide')}</Link></li>
            <li><Link className="hover:underline" to={PATHS.track}>{t('Track Application')}</Link></li>
            <li><Link className="hover:underline" to={PATHS.faq}>{t('FAQ')}</Link></li>
            <li><a className="hover:underline" href={APP_CONFIG.officialSite} target="_blank" rel="noreferrer">{t('University website')}</a></li>
          </ul>
        </div>
        <div>
          <h2 className="mb-2 text-base !text-white">{t('Contact')}</h2>
          <address className="space-y-1 not-italic">
            <p>{t(contact.address)}</p>
            <p>{t(contact.phone)}</p>
            <p>{t(contact.email)}</p>
          </address>
        </div>
      </div>
      <div className="border-t border-brand-800 py-3 text-center text-xs">
        {t('Frontend demonstration — not an official university service. ©')} {new Date().getFullYear()}
      </div>
    </footer>
  )
}
