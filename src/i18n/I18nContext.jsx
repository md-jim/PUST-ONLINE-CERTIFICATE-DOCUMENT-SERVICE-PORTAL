import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { getLanguage, setLanguage, syncLanguage, subscribeLanguage, tr, formatNumber, LANGUAGES } from './translate'

const I18nContext = createContext(null)

/** Holds the active language. Components call `useI18n()` to translate and to re-render when the language changes. */
export function I18nProvider({ children }) {
  const [lang, setLang] = useState(getLanguage)

  useEffect(() => {
    const unsubscribe = subscribeLanguage(setLang)
    const onStorage = () => syncLanguage() // another tab changed the preference
    window.addEventListener('storage', onStorage)
    return () => { unsubscribe(); window.removeEventListener('storage', onStorage) }
  }, [])

  // Keep the document language in step: screen readers pick the right voice, and CSS can target [lang].
  useEffect(() => { document.documentElement.lang = lang }, [lang])

  const t = useCallback((text, params) => tr(text, params), [lang]) // eslint-disable-line react-hooks/exhaustive-deps
  // Service / category names exist in both languages: show the active one first, the other as a secondary label.
  const value = useMemo(() => ({
    lang, setLang: setLanguage, t, n: (v) => formatNumber(v, lang), languages: LANGUAGES, isBn: lang === 'bn',
    nameOf: (item) => (lang === 'bn' ? item?.bn || item?.labelBn || item?.en || item?.label : item?.en ?? item?.label),
    altNameOf: (item) => (lang === 'bn' ? item?.en ?? item?.label : item?.bn ?? item?.labelBn),
  }), [lang, t])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>')
  return ctx
}
