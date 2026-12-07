import { Check } from 'lucide-react'
import { stageMeta } from '../../constants/workflow'
import { orgService } from '../../services/orgService'
import { cn } from '../../utils/cn'
import { useI18n } from '../../i18n/I18nContext'

/** Shows the application's workflow snapshot with the current stage highlighted. */
export default function StageTracker({ app }) {
  const { t } = useI18n()
  const { stages, index } = app.workflow
  const finished = app.status === 'completed'
  return (
    <ol className="flex flex-wrap gap-x-1 gap-y-2" aria-label={t('Workflow stages')}>
      {stages.map((st, i) => {
        const meta = stageMeta(st.id)
        const done = finished || i < index
        const current = !finished && i === index
        const office = st.officeId ? orgService.getOffice(st.officeId)?.name : null
        return (
          <li key={st.id} aria-current={current ? 'step' : undefined} className={cn('flex items-center gap-1.5 border px-2.5 py-1.5 text-xs', current ? 'border-brand-700 bg-brand-700 text-white' : done ? 'border-green-200 bg-green-50 text-ok' : 'border-line bg-white text-muted')}>
            {done && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
            <span>{i + 1}. {t(meta.label)}</span>
            {office && <span className="opacity-80">({t(office)})</span>}
            {done && <span className="sr-only">{t('(done)')}</span>}
          </li>
        )
      })}
    </ol>
  )
}
