import PageHeader from '../../components/ui/PageHeader'
import Button from '../../components/ui/Button'
import { PATHS } from '../../constants/routes'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useI18n } from '../../i18n/I18nContext'

export default function NotFoundPage() {
  const { t } = useI18n()
  useDocumentTitle('Page not found')
  return (
    <>
      <PageHeader title={t('Page not found')} description={t('The page you requested does not exist.')} />
      <Button to={PATHS.home}>{t('Back to home')}</Button>
    </>
  )
}
