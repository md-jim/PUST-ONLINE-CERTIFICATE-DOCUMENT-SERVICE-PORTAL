import { EmptyState } from './States'
import { useI18n } from '../../i18n/I18nContext'
import { cn } from '../../utils/cn'

/** columns: [{ key, header, render?(row), className? }]. `card(row)` adds a stacked mobile layout. */
export default function DataTable({ caption, columns, rows, rowKey = 'id', empty = 'Nothing to show.', emptyText, card }) {
  const { t } = useI18n()
  if (!rows.length) return <EmptyState title={empty} text={emptyText} />
  return (
    <>
      <div className={cn('relative overflow-x-auto border border-line bg-white', card && 'hidden md:block')}>
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{t(caption)}</caption>
          <thead className="bg-surface text-muted"><tr>{columns.map((c) => <th key={c.key} scope="col" className="whitespace-nowrap px-3 py-2 font-medium">{typeof c.header === 'string' ? t(c.header) : c.header}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => <tr key={r[rowKey]}>{columns.map((c) => <td key={c.key} className={cn('px-3 py-2 align-top', c.className)}>{c.render ? c.render(r) : (typeof r[c.key] === 'string' ? t(r[c.key]) : r[c.key])}</td>)}</tr>)}
          </tbody>
        </table>
      </div>
      {card && <ul className="space-y-3 md:hidden">{rows.map((r) => <li key={r[rowKey]} className="border border-line bg-white p-3 text-sm">{card(r)}</li>)}</ul>}
    </>
  )
}
