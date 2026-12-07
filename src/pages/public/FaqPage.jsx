import { useMemo, useState } from 'react'
import PageIntro from '../../components/public/PageIntro'
import Accordion from '../../components/ui/Accordion'
import Button from '../../components/ui/Button'
import { faqs } from '../../mockData/faqs'
import { PATHS } from '../../constants/routes'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useI18n } from '../../i18n/I18nContext'

export default function FaqPage() {
  const { t } = useI18n()
  useDocumentTitle('FAQ')
  const [q, setQ] = useState('')
  const items = useMemo(() => {
    const term = q.trim().toLowerCase()
    return faqs.filter((f) => !term || `${f.question} ${f.answer}`.toLowerCase().includes(term))
  }, [q])
  return (
    <>
      <PageIntro title={t('Frequently Asked Questions')} titleBn="সচরাচর জিজ্ঞাসা" />
      <div className="mb-4 max-w-sm">
        <label htmlFor="faq-search" className="sr-only">{t('Search questions')}</label>
        <input id="faq-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Search questions')} className="field-input" />
      </div>
      {items.length ? <Accordion key={q} items={items} /> : <p className="text-muted">{t('No questions match your search.')}</p>}
      <div className="mt-8 flex flex-wrap items-center gap-3 text-sm text-muted">
        <span>{t('Still need help?')}</span><Button to={PATHS.contact} variant="outline" size="sm">{t('Contact us')}</Button>
      </div>
    </>
  )
}
