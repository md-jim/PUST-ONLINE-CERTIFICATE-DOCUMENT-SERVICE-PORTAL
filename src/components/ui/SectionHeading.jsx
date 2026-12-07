import { Link } from 'react-router-dom'
import { useI18n } from '../../i18n/I18nContext'

export default function SectionHeading({ id, title, titleBn, description, linkTo, linkLabel }) {
  const { t, isBn } = useI18n()
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
      <div>
        <h2 id={id} className="text-xl sm:text-2xl">{t(title)}</h2>
        {titleBn && !isBn && <p lang="bn" className="text-sm text-brand-700">{titleBn}</p>}
        {description && <p className="mt-1 max-w-prose text-sm text-muted">{t(description)}</p>}
      </div>
      {linkTo && <Link to={linkTo} className="text-sm font-medium text-brand-700 hover:underline">{t(linkLabel)}</Link>}
    </div>
  )
}
