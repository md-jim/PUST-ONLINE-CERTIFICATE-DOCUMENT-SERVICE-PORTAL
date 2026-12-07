import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Lock } from 'lucide-react'
import PageHeader from '../../components/ui/PageHeader'
import FormField from '../../components/ui/FormField'
import Button from '../../components/ui/Button'
import { QueryBoundary } from '../../components/ui/States'
import { contactUpdateSchema } from '../../validation/authSchema'
import { studentService } from '../../services/studentService'
import { useAuth } from '../../hooks/useAuth'
import { useAsyncData } from '../../hooks/useAsyncData'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useI18n } from '../../i18n/I18nContext'
import { tr } from '../../i18n/translate'

function ReadOnlyField({ label, value }) {
  const { t } = useI18n()
  return (
    <div>
      <p className="field-label flex items-center gap-1">{label}<Lock className="h-3 w-3 text-muted" aria-label={t('Read-only')} /></p>
      <p aria-readonly="true" className="rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink">{value || '—'}</p>
    </div>
  )
}

function ContactForm({ profile, onSaved }) {
  const { t } = useI18n()
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const { register, handleSubmit, reset, formState: { errors, isSubmitting, isDirty } } = useForm({
    resolver: zodResolver(contactUpdateSchema), defaultValues: { email: profile.email, mobile: profile.mobile },
  })

  const onSubmit = async (values) => {
    setSaved(false); setError('')
    try { await studentService.updateContact(profile.id, values); reset(values); onSaved(); setSaved(true) }
    catch (e) { setError(e.message) }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {saved && <p role="status" className="rounded-sm bg-green-50 px-3 py-2 text-sm text-ok">{t('Contact information updated.')}</p>}
      {error && <p role="alert" className="rounded-sm bg-red-50 px-3 py-2 text-sm text-danger">{error}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label={t('Email')} error={errors.email?.message} inputProps={{ type: 'email', autoComplete: 'email', ...register('email') }} />
        <FormField label={t('Mobile number')} error={errors.mobile?.message} inputProps={{ type: 'tel', autoComplete: 'tel', ...register('mobile') }} />
      </div>
      <Button type="submit" disabled={isSubmitting || !isDirty}>{isSubmitting ? t('Saving…') : t('Save contact information')}</Button>
    </form>
  )
}

export default function ProfilePage() {
  const { t } = useI18n()
  useDocumentTitle('My Profile')
  const { user, refreshSession } = useAuth()
  const query = useAsyncData(() => studentService.fetchProfile(user.id), [user.id])

  return (
    <section>
      <PageHeader title={t('My Profile')} description={t('Your academic details are maintained by the university and cannot be edited here.')} />
      <QueryBoundary query={query} loadingLabel="Loading profile…">
        {(p) => (
          <div className="max-w-3xl space-y-8">
            <section aria-labelledby="acad" className="border border-line bg-white p-5">
              <h2 id="acad" className="mb-4 text-lg">{t('Academic information')}</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <ReadOnlyField label={t('Full name')} value={p.name} />
                <ReadOnlyField label={t('Roll number')} value={p.roll} />
                <ReadOnlyField label={t('Registration number')} value={p.registration} />
                <ReadOnlyField label={t('Faculty')} value={tr(p.faculty)} />
                <ReadOnlyField label={t('Department')} value={tr(p.department)} />
                <ReadOnlyField label={t('Degree')} value={tr(p.degree)} />
                <ReadOnlyField label={t('Session')} value={tr(p.session)} />
              </div>
              <p className="mt-4 text-xs text-muted">{t('To correct academic details, contact your department or the responsible office.')}</p>
            </section>
            <section aria-labelledby="contact" className="border border-line bg-white p-5">
              <h2 id="contact" className="mb-4 text-lg">{t('Contact information')}</h2>
              <ContactForm profile={p} onSaved={refreshSession} />
            </section>
          </div>
        )}
      </QueryBoundary>
    </section>
  )
}
