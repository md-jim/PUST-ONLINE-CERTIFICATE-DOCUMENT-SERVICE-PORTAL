import { useId, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '../../utils/cn'
import { useI18n } from '../../i18n/I18nContext'

/** items: [{ id, question, answer }]. One panel open at a time. */
export default function Accordion({ items }) {
  const { t } = useI18n()
  const [openId, setOpenId] = useState(null)
  const base = useId()
  return (
    <div className="divide-y divide-line border border-line bg-white">
      {items.map((it) => {
        const open = openId === it.id
        return (
          <div key={it.id}>
            <h3 className="text-base">
              <button
                type="button"
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-medium text-brand-900 hover:bg-brand-50"
                aria-expanded={open}
                aria-controls={`${base}-${it.id}`}
                onClick={() => setOpenId(open ? null : it.id)}
              >
                {t(it.question)}
                <ChevronDown className={cn('h-4 w-4 shrink-0 transition-transform', open && 'rotate-180')} aria-hidden="true" />
              </button>
            </h3>
            <div id={`${base}-${it.id}`} role="region" hidden={!open} className="px-4 pb-4 text-sm text-muted">{t(it.answer)}</div>
          </div>
        )
      })}
    </div>
  )
}
