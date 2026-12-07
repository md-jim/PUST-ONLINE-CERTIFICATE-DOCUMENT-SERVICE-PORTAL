import PageHeader from '../../components/ui/PageHeader'
import Accordion from '../../components/ui/Accordion'
import ContactInfo from '../../components/public/ContactInfo'
import Button from '../../components/ui/Button'
import { faqs } from '../../mockData/faqs'
import { PATHS } from '../../constants/routes'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useI18n } from '../../i18n/I18nContext'

export default function HelpPage() {
  const { t } = useI18n()
  useDocumentTitle('Help & Support')
  return (
    <section>
      <PageHeader title={t('Help & Support')} description={t('Answers to common questions and how to reach the university.')} />
      <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
        <div><h2 className="mb-3 text-lg">{t('Frequently asked questions')}</h2><Accordion items={faqs} /></div>
        <aside className="h-fit space-y-4 border border-line bg-white p-5" aria-labelledby="support">
          <h2 id="support" className="text-lg">{t('Contact')}</h2>
          <ContactInfo />
          <div className="flex flex-wrap gap-2">
            <Button to={PATHS.guide} variant="outline" size="sm">{t('Application guidelines')}</Button>
            <Button to={PATHS.contact} variant="outline" size="sm">{t('Send a message')}</Button>
          </div>
        </aside>
      </div>
    </section>
  )
}
