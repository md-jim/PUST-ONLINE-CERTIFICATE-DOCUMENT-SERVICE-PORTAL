import { useI18n } from '../../i18n/I18nContext'
import { cn } from '../../utils/cn'

/** English | বাংলা toggle. The choice is saved in LocalStorage and applies to the public site, student portal and admin portal. */
export default function LanguageSwitcher({ className, tone = 'light' }) {
  const { lang, setLang, languages, t } = useI18n()
  const dark = tone === 'dark'
  return (
    <div role="group" aria-label={t('Language')} className={cn('inline-flex overflow-hidden rounded-md border text-xs font-medium', dark ? 'border-brand-300/60' : 'border-line', className)}>
      {languages.map((l) => (
        <button
          key={l.code} type="button" lang={l.code} onClick={() => setLang(l.code)} aria-pressed={lang === l.code}
          title={l.label}
          className={cn('px-2.5 py-1 transition-colors', lang === l.code
            ? (dark ? 'bg-white text-brand-900' : 'bg-brand-700 text-white')
            : (dark ? 'text-brand-100 hover:bg-brand-800' : 'bg-white text-ink hover:bg-brand-50'))}
        >{l.label}</button>
      ))}
    </div>
  )
}
