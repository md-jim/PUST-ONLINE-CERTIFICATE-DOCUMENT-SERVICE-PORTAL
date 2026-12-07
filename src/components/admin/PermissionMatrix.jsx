import { PERMISSION_MATRIX } from '../../constants/permissionMatrix'
import { useI18n } from '../../i18n/I18nContext'

export default function PermissionMatrix() {
  const { t } = useI18n()
  return (
    <details className="border border-line bg-white">
      <summary className="cursor-pointer px-4 py-3 text-base font-semibold text-brand-900">{t('Role permissions')}</summary>
      <div className="relative overflow-x-auto border-t border-line">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{t('Permissions by role')}</caption>
          <thead className="bg-surface text-muted"><tr><th scope="col" className="px-3 py-2 font-medium">{t('Capability')}</th><th scope="col" className="px-3 py-2 font-medium">{t('Super Admin')}</th><th scope="col" className="px-3 py-2 font-medium">{t('Department Officer')}</th><th scope="col" className="px-3 py-2 font-medium">{t('Office Officer')}</th></tr></thead>
          <tbody className="divide-y divide-line">
            {PERMISSION_MATRIX.map(([cap, ...cells]) => (
              <tr key={cap}><th scope="row" className="px-3 py-2 font-normal">{t(cap)}</th>{cells.map((c, i) => <td key={i} className={`px-3 py-2 ${c === '–' ? 'text-muted' : ''}`}>{t(c)}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}
