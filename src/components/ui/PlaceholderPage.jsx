import { Construction } from 'lucide-react'
import PageHeader from './PageHeader'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useI18n } from '../../i18n/I18nContext'

/** Shared stub for modules that are routed but not yet built. */
export default function PlaceholderPage({ title, description, note = 'This module is a placeholder and will be implemented in a later phase.' }) {
  const { t } = useI18n()
  useDocumentTitle(title)
  return (
    <section>
      <PageHeader title={title} description={description} />
      <div className="flex items-start gap-3 rounded-md border border-dashed border-brand-200 bg-brand-50/50 p-5 text-sm text-brand-800">
        <Construction className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <p>{t(note)}</p>
      </div>
    </section>
  )
}
