import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from 'react-router-dom'
import { ArrowLeft, MailCheck } from 'lucide-react'
import FormField from '../../components/ui/FormField'
import Button from '../../components/ui/Button'
import { forgotPasswordSchema } from '../../validation/authSchema'
import { authService } from '../../services/authService'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { PATHS } from '../../constants/routes'
import { useI18n } from '../../i18n/I18nContext'

export default function ForgotPasswordPage() {
  const { t } = useI18n()
  useDocumentTitle('Forgot Password')
  const [done, setDone] = useState(false)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(forgotPasswordSchema) })
  const onSubmit = async () => { await authService.requestPasswordReset(); setDone(true) }

  return (
    <div className="mx-auto max-w-md">
      <Link to={PATHS.login} className="mb-4 inline-flex items-center gap-1 text-sm text-brand-700 hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('Back to sign in')}</Link>
      <h1 className="mb-2 text-2xl">{t('Forgot password')}</h1>
      <p className="mb-6 text-sm text-muted">{t('Enter your roll number and registration number to request a password reset.')}</p>
      {done ? (
        <div role="status" className="flex gap-3 border border-green-200 bg-green-50 p-4 text-sm text-ok">
          <MailCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p>{t('If the details match a student account, reset instructions will be sent. This is a demonstration — no message is actually sent and the real reset process is to be confirmed.')}</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4 border border-line p-6">
          <FormField label={t('Roll Number')} error={errors.roll?.message} inputProps={register('roll')} />
          <FormField label={t('Registration Number')} error={errors.registration?.message} inputProps={register('registration')} />
          <Button type="submit" className="w-full" disabled={isSubmitting}>{isSubmitting ? t('Submitting…') : t('Request reset')}</Button>
        </form>
      )}
    </div>
  )
}
