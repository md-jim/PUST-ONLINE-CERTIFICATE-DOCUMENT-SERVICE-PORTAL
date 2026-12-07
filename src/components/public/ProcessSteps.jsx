import StatusBadge from '../ui/StatusBadge'
import { useI18n } from '../../i18n/I18nContext'

/** Ordered stages of an application. `showBadges` adds the matching status label. */
export default function ProcessSteps({ stages, showBadges = false }) {
  const { t } = useI18n()
  return (
    <ol className="space-y-0">
      {stages.map((st, i) => (
        <li key={st.status} className="relative flex gap-4 pb-6 last:pb-0">
          {i < stages.length - 1 && <span className="absolute left-[15px] top-8 h-[calc(100%-2rem)] w-px bg-brand-200" aria-hidden="true" />}
          <span className="z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-700 text-sm font-semibold text-white" aria-hidden="true">{i + 1}</span>
          <div>
            <h3 className="text-base">{t(st.title)}</h3>
            <p className="mt-0.5 max-w-prose text-sm text-muted">{t(st.text)}</p>
            {showBadges && st.status !== 'decision' && <div className="mt-1"><StatusBadge status={st.status} /></div>}
          </div>
        </li>
      ))}
    </ol>
  )
}
