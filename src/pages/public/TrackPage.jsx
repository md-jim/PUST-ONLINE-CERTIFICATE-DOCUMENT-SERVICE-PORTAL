import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { SearchX } from 'lucide-react'
import PageIntro from '../../components/public/PageIntro'
import FormField from '../../components/ui/FormField'
import Button from '../../components/ui/Button'
import StatusBadge from '../../components/ui/StatusBadge'
import { trackSchema } from '../../validation/publicSchemas'
import { trackingService } from '../../services/trackingService'
import { useLiveData } from '../../hooks/useLiveData'
import { formatDate } from '../../utils/format'
import { PATHS } from '../../constants/routes'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useI18n } from '../../i18n/I18nContext'
import { trList } from '../../i18n/translate'

export default function TrackPage() {
  const { t } = useI18n()
  useDocumentTitle('Track Application')
  const [params] = useSearchParams()
  const [query, setQuery] = useState(null) // the last submitted { applicationId, studentId }
  // undefined = not searched, null = no match. Live: status changes made in the Admin Portal appear without re-searching.
  const result = useLiveData(() => (query ? trackingService.lookup(query) : undefined))
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(trackSchema),
    defaultValues: { applicationId: params.get('id') ?? '', studentId: '' },
  })

  const onSubmit = (values) => setQuery(values)

  return (
    <>
      <PageIntro title={t('Track Application')} titleBn="আবেদনের অবস্থা দেখুন" description={t('Enter your Application ID and Student ID to see the current status. Only limited, non-personal information is shown.')} />
      <div className="grid gap-8 lg:grid-cols-2">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="h-fit space-y-4 border border-line p-5">
          <FormField label={t('Application ID')} error={errors.applicationId?.message} inputProps={{ autoComplete: 'off', ...register('applicationId') }} />
          <FormField label={t('Student ID (Roll Number)')} hint={t('Used to confirm that the application is yours.')} error={errors.studentId?.message} inputProps={{ autoComplete: 'off', ...register('studentId') }} />
          <Button type="submit" className="w-full">{t('Track')}</Button>
          <p className="text-xs text-muted">{t('Demo: APP-0001 or APP-0002 with Student ID DEMO-0001.')}</p>
        </form>

        <section aria-live="polite" aria-label={t('Tracking result')}>
          {result === undefined && <p className="text-sm text-muted">{t('Results will appear here.')}</p>}
          {result === null && (
            <div role="alert" className="flex gap-3 border border-red-200 bg-red-50 p-4 text-sm text-danger">
              <SearchX className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <p>{t('No application found for these details. Check the Application ID and Student ID and try again.')}</p>
            </div>
          )}
          {result && (
            <div className="border border-line bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div><p className="text-xs text-muted">{t('Application ID')}</p><p className="font-semibold text-brand-900">{result.id}</p></div>
                <StatusBadge status={result.status} />
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div className="col-span-2"><dt className="text-muted">{t('Document')}</dt><dd className="font-medium">{trList(result.documentName)}</dd></div>
                <div><dt className="text-muted">{t('Submitted')}</dt><dd>{formatDate(result.submittedAt)}</dd></div>
                <div><dt className="text-muted">{t('Last updated')}</dt><dd>{formatDate(result.updatedAt)}</dd></div>
              </dl>
              <h2 className="mb-2 mt-5 text-sm">{t('Progress')}</h2>
              <ul className="space-y-2 text-sm">
                {result.stages.map((s, i) => (
                  <li key={i} className="flex items-center justify-between gap-2 border-t border-line pt-2"><StatusBadge status={s.status} /><span className="text-muted">{formatDate(s.at)}</span></li>
                ))}
              </ul>
              <p className="mt-4 text-xs text-muted">{t('For full details,')} <a className="text-brand-700 underline" href={PATHS.login}>{t('sign in to the Student Portal')}</a>.</p>
            </div>
          )}
        </section>
      </div>
    </>
  )
}
