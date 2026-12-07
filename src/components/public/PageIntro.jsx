import { useI18n } from '../../i18n/I18nContext'

const BANGLA = /[\u0980-\u09FF]/

/** Title band used at the top of inner public pages. `titleBn` is the secondary-language line (hidden when it would just repeat the Bangla title). */
export default function PageIntro({ title, titleBn, description, children }) {
  const { t, isBn } = useI18n()
  const showSub = titleBn && !(isBn && BANGLA.test(titleBn))
  return (
    <div className="mb-8 border-b border-line pb-6">
      <h1 className="text-2xl sm:text-3xl">{t(title)}</h1>
      {showSub && <p lang={BANGLA.test(titleBn) ? 'bn' : 'en'} className="mt-1 text-brand-700">{titleBn}</p>}
      {description && <p className="mt-2 max-w-2xl text-muted">{t(description)}</p>}
      {children}
    </div>
  )
}
