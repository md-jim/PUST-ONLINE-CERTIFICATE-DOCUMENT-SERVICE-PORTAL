import { useEffect } from 'react'
import { APP_CONFIG } from '../constants/config'
import { useI18n } from '../i18n/I18nContext'

/** Sets the browser tab title in the active language (re-applied when the language changes). */
export function useDocumentTitle(title) {
  const { t } = useI18n()
  useEffect(() => {
    const site = t('{0} Document Portal', [APP_CONFIG.universityShort])
    document.title = title ? `${t(title)} | ${site}` : site
  }, [title, t])
}
