import PageIntro from '../../components/public/PageIntro'
import ProcessSteps from '../../components/public/ProcessSteps'
import Button from '../../components/ui/Button'
import { processStages } from '../../mockData/processStages'
import { PATHS } from '../../constants/routes'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useI18n } from '../../i18n/I18nContext'

export default function ProcessPage() {
  const { t } = useI18n()
  useDocumentTitle('Application Process')
  return (
    <>
      <PageIntro title={t('Application Process')} titleBn="আবেদন প্রক্রিয়া" description={t('The stages an application passes through, from submission to collection. Timelines are to be confirmed per service.')} />
      <div className="max-w-2xl"><ProcessSteps stages={processStages} showBadges /></div>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button to={PATHS.services}>{t('Apply Now')}</Button>
        <Button to={PATHS.track} variant="outline">{t('Track Application')}</Button>
      </div>
    </>
  )
}
