import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { CheckCircle2, SearchX } from 'lucide-react'
import PageIntro from '../../components/public/PageIntro'
import FormField from '../../components/ui/FormField'
import Button from '../../components/ui/Button'
import { verifyDocumentSchema } from '../../validation/authSchema'
import { verificationService } from '../../services/verificationService'
import { useLiveData } from '../../hooks/useLiveData'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { formatDate } from '../../utils/format'
import { tr, trList } from '../../i18n/translate'
import { useI18n } from '../../i18n/I18nContext'

export default function VerifyDocumentPage() {
  const { t } = useI18n()
  useDocumentTitle('Verify Document')
  const [query, setQuery] = useState('')
  const result = useLiveData(() => (query ? verificationService.verify(query) : undefined)) // undefined = nothing searched, null = no match
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(verifyDocumentSchema), defaultValues: { applicationId: '' } })

  return (
    <div className="mx-auto max-w-2xl">
      <PageIntro title="Verify Document" titleBn="ডকুমেন্ট যাচাই" description="Check whether a document was issued through this portal, using the Application ID printed on or given with it." />
      <form onSubmit={handleSubmit(({ applicationId }) => setQuery(applicationId))} noValidate className="space-y-4 border border-line bg-white p-4 sm:p-6">
        <FormField label="Application ID" error={errors.applicationId?.message} hint="e.g. APP-0008" inputProps={register('applicationId')} />
        <Button type="submit">{t('Verify')}</Button>
      </form>

      <section aria-live="polite" className="mt-6">
        {result === undefined && <p className="text-sm text-muted">{t('Results will appear here.')}</p>}
        {result === null && (
          <div role="status" className="flex gap-3 border border-line bg-surface p-4 text-sm">
            <SearchX className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
            <p>{t('No issued document was found for this reference. Check the Application ID and try again.')}</p>
          </div>
        )}
        {result && (
          <div role="status" className="border border-green-200 bg-green-50 p-4">
            <p className="flex items-center gap-2 font-medium text-ok"><CheckCircle2 className="h-5 w-5" aria-hidden="true" />{t('This document was issued through the portal.')}</p>
            <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
              <div><dt className="text-muted">{t('Application ID')}</dt><dd className="font-medium">{result.applicationId}</dd></div>
              <div><dt className="text-muted">{t('Document')}</dt><dd className="font-medium">{trList(result.documentName)}</dd></div>
              <div><dt className="text-muted">{t('Issued on')}</dt><dd>{formatDate(result.issuedAt)}</dd></div>
              <div><dt className="text-muted">{t('Holder (partly hidden)')}</dt><dd>{result.holder}</dd></div>
              <div><dt className="text-muted">{t('Department')}</dt><dd>{tr(result.department)}</dd></div>
            </dl>
          </div>
        )}
      </section>
      <p className="mt-6 text-xs text-muted">{t('Demonstration only. This is not an official verification service; the official process is to be confirmed by the university.')}</p>
    </div>
  )
}
