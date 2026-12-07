import { useI18n } from '../../i18n/I18nContext'

export default function PageHeader({ title, description, actions }) {
  const { t } = useI18n()
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
      <div>
        <h1 className="text-2xl">{t(title)}</h1>
        {description && <p className="mt-1 max-w-prose text-sm text-muted">{t(description)}</p>}
      </div>
      {actions}
    </div>
  )
}
