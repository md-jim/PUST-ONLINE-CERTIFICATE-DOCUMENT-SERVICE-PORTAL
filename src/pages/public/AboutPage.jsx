import PageIntro from '../../components/public/PageIntro'
import Button from '../../components/ui/Button'
import { APP_CONFIG } from '../../constants/config'
import { PATHS } from '../../constants/routes'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useI18n } from '../../i18n/I18nContext'

const blocks = [
  ['What the portal is', 'A single online place where students request university documents, upload supporting files, follow progress and respond to queries from university offices.'],
  ['Who it is for', 'Students and former students of the university who need certificates or documents, and the officers who review and process those requests.'],
  ['What you can do', 'Apply for documents, check requirements, track status with your Application ID, and communicate with the responsible office from your account.'],
  ['What officers do', 'Department and office officers review, verify, process and approve applications. Super administrators manage services and officer accounts.'],
]

export default function AboutPage() {
  const { t } = useI18n()
  useDocumentTitle('About Portal')
  return (
    <>
      <PageIntro title={t('About the Portal')} titleBn="পোর্টাল সম্পর্কে" description={t('{0} {1}.', [t(APP_CONFIG.universityName), t(APP_CONFIG.portalName)])} />
      <div className="grid gap-4 md:grid-cols-2">
        {blocks.map(([heading, p]) => (
          <section key={heading} className="border border-line p-5"><h2 className="mb-1 text-lg">{t(heading)}</h2><p className="text-sm text-muted">{t(p)}</p></section>
        ))}
      </div>
      <p className="mt-6 border-l-4 border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800">
        {t('This is a frontend demonstration. Official policies, fees and processing times will be published only after confirmation by the university.')}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button to={PATHS.services}>{t('View services')}</Button>
        <Button to={PATHS.guide} variant="outline">{t('Application guidelines')}</Button>
      </div>
    </>
  )
}
