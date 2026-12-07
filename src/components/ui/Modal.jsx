import { useEffect, useId, useRef } from 'react'
import { X } from 'lucide-react'
import { useI18n } from '../../i18n/I18nContext'

const FOCUSABLE = 'a[href],button:not([disabled]),textarea,input:not([type=hidden]),select,[tabindex]:not([tabindex="-1"])'

/** Accessible modal: Esc closes, focus is trapped and restored, click on backdrop closes. */
export default function Modal({ open, title, onClose, children, wide = false }) {
  const { t } = useI18n()
  const id = useId()
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    const prev = document.activeElement
    const first = ref.current?.querySelector('input:not([readonly]),textarea,select') ?? ref.current
    first?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') return onClose()
      if (e.key !== 'Tab') return
      const items = [...ref.current.querySelectorAll(FOCUSABLE)]
      if (!items.length) return
      const [a, z] = [items[0], items.at(-1)]
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus() }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); prev?.focus?.() }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} className={`max-h-[90vh] w-full overflow-y-auto bg-white shadow-xl outline-none ${wide ? 'max-w-2xl' : 'max-w-lg'}`}>
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-3">
          <h2 id={id} className="text-lg">{typeof title === 'string' ? t(title) : title}</h2>
          <button type="button" onClick={onClose} aria-label={t('Close dialog')} className="rounded-md p-1 hover:bg-brand-50"><X className="h-5 w-5" aria-hidden="true" /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}
