import { Link } from 'react-router-dom'
import PageIntro from '../../components/public/PageIntro'
import { guidelineSteps, beforeYouStart } from '../../mockData/guidelines'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useI18n } from '../../i18n/I18nContext'

export default function GuidelinesPage() {
  const { t } = useI18n()
  useDocumentTitle('Application Guidelines')
  return (
    <>
      <PageIntro title={t('Application Guidelines')} titleBn="আবেদনের নির্দেশিকা" description={t('Follow these steps to apply for a document and collect it.')} />
      <div className="grid gap-8 lg:grid-cols-[2fr_1fr]">
        <ol className="space-y-4">
          {guidelineSteps.map((st, i) => (
            <li key={st.id} className="flex gap-4 border border-line p-4">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-700 text-sm font-semibold text-white" aria-hidden="true">{i + 1}</span>
              <div>
                <h2 className="text-base">{t(st.title)}</h2>
                <p className="mt-1 text-sm text-muted">{t(st.text)}</p>
                {st.action && <Link to={st.action.to} className="mt-2 inline-block text-sm font-medium text-brand-700 hover:underline">{t(st.action.label)}</Link>}
              </div>
            </li>
          ))}
        </ol>
        <aside className="h-fit border border-brand-200 bg-brand-50 p-4" aria-labelledby="before">
          <h2 id="before" className="mb-2 text-base">{t('Before you start')}</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm text-brand-900">{beforeYouStart.map((b) => <li key={b}>{t(b)}</li>)}</ul>
        </aside>
      </div>
    </>
  )
}
