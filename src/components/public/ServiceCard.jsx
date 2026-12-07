import { Link } from 'react-router-dom'
import Button from '../ui/Button'
import { applyPath, servicePath } from '../../constants/routes'
import { useI18n } from '../../i18n/I18nContext'

export default function ServiceCard({ service }) {
  const { t, nameOf, altNameOf, isBn } = useI18n()
  return (
    <article className="flex flex-col border border-line bg-white p-4">
      <h3 className="text-base">
        <Link to={servicePath(service.slug)} className="hover:text-brand-600 hover:underline">{nameOf(service)}</Link>
      </h3>
      <p lang={isBn ? 'en' : 'bn'} className="text-sm text-brand-700">{altNameOf(service)}</p>
      <p className="mt-2 flex-1 text-sm text-muted">{t(service.description)}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button to={applyPath(service.slug)} size="sm">{t('Apply Now')}</Button>
        <Button to={servicePath(service.slug)} size="sm" variant="outline">{t('Details')}</Button>
      </div>
    </article>
  )
}
