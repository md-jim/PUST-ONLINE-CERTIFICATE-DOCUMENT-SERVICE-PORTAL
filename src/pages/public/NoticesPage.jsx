import { useMemo, useState } from 'react'
import PageIntro from '../../components/public/PageIntro'
import NoticeCard from '../../components/public/NoticeCard'
import { NOTICE_CATEGORIES } from '../../mockData/notices'
import { noticeService } from '../../services/noticeService'
import { useLiveData } from '../../hooks/useLiveData'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { cn } from '../../utils/cn'
import { useI18n } from '../../i18n/I18nContext'

export default function NoticesPage() {
  const { t } = useI18n()
  useDocumentTitle('Notices')
  const notices = useLiveData(noticeService.listPublished)
  const [category, setCategory] = useState('All')
  const [q, setQ] = useState('')
  const visible = useMemo(() => {
    const term = q.trim().toLowerCase()
    return [...notices]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((n) => (category === 'All' || n.category === category) && (!term || `${n.title} ${n.summary}`.toLowerCase().includes(term)))
  }, [category, q, notices])

  return (
    <>
      <PageIntro title={t('Notices')} titleBn="নোটিশ" description={t('Announcements about document services. Items below are samples for demonstration.')} />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label={t('Filter by category')}>
          {['All', ...NOTICE_CATEGORIES].map((c) => (
            <button key={c} type="button" onClick={() => setCategory(c)} aria-pressed={category === c}
              className={cn('rounded-md border px-3 py-1.5 text-sm', category === c ? 'border-brand-700 bg-brand-700 text-white' : 'border-line hover:bg-brand-50')}>{t(c)}</button>
          ))}
        </div>
        <div className="w-full sm:w-64">
          <label htmlFor="notice-search" className="sr-only">{t('Search notices')}</label>
          <input id="notice-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Search notices')} className="field-input" />
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">{visible.map((n) => <NoticeCard key={n.id} notice={n} />)}</div>
      {visible.length === 0 && <p className="text-muted">{t('No notices found.')}</p>}
    </>
  )
}
