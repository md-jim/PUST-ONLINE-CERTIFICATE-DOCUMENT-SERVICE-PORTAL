import { Check } from 'lucide-react'
import { cn } from '../../utils/cn'
import { useI18n } from '../../i18n/I18nContext'

/** steps: [{id,label}], current: index. Earlier steps are clickable unless `locked`. */
export default function StepProgress({ steps, current, onSelect, locked = false }) {
  const { t, n } = useI18n()
  const pct = Math.round(((current + 1) / steps.length) * 100)
  return (
    <nav aria-label={t('Application progress')} className="mb-8">
      <div className="sm:hidden">
        <p className="mb-1 text-sm font-medium text-brand-900">{t('Step {0} of {1}: {2}', [n(current + 1), n(steps.length), t(steps[current].label)])}</p>
        <div className="h-1.5 w-full bg-brand-100" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={current + 1}>
          <div className="h-full bg-brand-700" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <ol className="hidden items-start sm:flex">
        {steps.map((s, i) => {
          const done = i < current || (locked && i <= current)
          const active = i === current && !locked
          const clickable = !locked && i < current
          return (
            <li key={s.id} className="relative flex-1 text-center" aria-current={active ? 'step' : undefined}>
              {i > 0 && <span className={cn('absolute left-[-50%] right-[50%] top-4 h-0.5', i <= current ? 'bg-brand-700' : 'bg-line')} aria-hidden="true" />}
              <button type="button" disabled={!clickable} onClick={() => onSelect?.(i)}
                className="relative z-10 inline-flex flex-col items-center gap-1 disabled:cursor-default">
                <span className={cn('flex h-8 w-8 items-center justify-center rounded-full border-2 text-sm font-semibold',
                  done ? 'border-brand-700 bg-brand-700 text-white' : active ? 'border-brand-700 bg-white text-brand-700' : 'border-line bg-white text-muted')}>
                  {done ? <Check className="h-4 w-4" aria-hidden="true" /> : i + 1}
                </span>
                <span className={cn('text-xs', active ? 'font-semibold text-brand-900' : 'text-muted')}>{t(s.label)}</span>
                {done && <span className="sr-only">{t('(completed)')}</span>}
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
