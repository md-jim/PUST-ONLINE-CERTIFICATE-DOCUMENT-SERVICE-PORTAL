import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import FormField from '../../components/ui/FormField'
import Button from '../../components/ui/Button'
import { loginSchema } from '../../validation/authSchema'
import { useAuth } from '../../hooks/useAuth'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { isAdminRole } from '../../constants/roles'
import { PATHS } from '../../constants/routes'
import { useI18n } from '../../i18n/I18nContext'

export default function AdminLoginPage() {
  const { t } = useI18n()
  useDocumentTitle('Administration Sign In')
  const { user, loginStaff } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [error, setError] = useState('')
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(loginSchema) })

  if (user && isAdminRole(user.role)) return <Navigate to={PATHS.admin} replace />

  const onSubmit = async (values) => {
    setError('')
    try {
      await loginStaff(values)
      const from = location.state?.from
      navigate(from ? `${from.pathname}${from.search}` : PATHS.admin, { replace: true })
    } catch (e) { setError(e.message) }
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-6 text-2xl">{t('Administration sign in')}</h1>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4 border border-line p-6">
        {error && <p role="alert" className="rounded-sm bg-red-50 px-3 py-2 text-sm text-danger">{error}</p>}
        <FormField label={t('Email')} error={errors.email?.message} inputProps={{ type: 'email', autoComplete: 'username', ...register('email') }} />
        <FormField label={t('Password')} error={errors.password?.message} inputProps={{ type: 'password', autoComplete: 'current-password', ...register('password') }} />
        <Button type="submit" className="w-full" disabled={isSubmitting}>{isSubmitting ? t('Signing in…') : t('Sign in')}</Button>
      </form>
      <p className="mt-4 text-xs text-muted">{t('Demo only. Accounts: super@demo.test, dept@demo.test or office@demo.test — password: demo1234')}</p>
    </div>
  )
}
