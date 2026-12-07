
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import { Eye, EyeOff, Loader2 } from 'lucide-react'

import FormField from '../../components/ui/FormField'
import Button from '../../components/ui/Button'
import { studentLoginSchema } from '../../validation/authSchema'
import { useAuth } from '../../hooks/useAuth'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { ROLES } from '../../constants/roles'
import { PATHS } from '../../constants/routes'
import { useI18n } from '../../i18n/I18nContext'

const DEPARTMENTS = [
  'Computer Science and Engineering',
  'Electrical and Electronic Engineering',
  'Electrical, Electronic and Communication Engineering',
  'Information and Communication Engineering',
  'Civil Engineering',
  'Architecture',
  'Urban and Regional Planning',
  'Mathematics',
  'Physics',
  'Pharmacy',
  'Chemistry',
  'Statistics and Data Science',
  'Business Administration',
  'Tourism and Hospitality Management',
  'Economics',
  'Bangla',
  'Social Work',
  'English',
  'Public Administration',
  'History',
  'Geography and Environment',
]

export default function StudentLoginPage() {
  const { t, isBn } = useI18n()

  useDocumentTitle('Student Sign In')

  const { user, loginStudent } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [error, setError] = useState('')
  const [show, setShow] = useState(false)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(studentLoginSchema),
    defaultValues: {
      roll: '',
      registration: '',
      password: '',
    },
  })

  // Automatically fill login credentials after registration
  useEffect(() => {
    const saved = sessionStorage.getItem(
      'studentRegistrationCredentials'
    )

    if (!saved) return

    try {
      const credentials = JSON.parse(saved)

      reset({
        roll: String(credentials.roll || ''),
        registration: String(credentials.registration || ''),
        password: String(credentials.password || ''),
      })
    } catch (error) {
      console.error(
        'Unable to restore registration credentials:',
        error
      )

      sessionStorage.removeItem(
        'studentRegistrationCredentials'
      )
    }
  }, [reset])

  // Redirect already logged-in students
  if (user?.role === ROLES.STUDENT) {
    return <Navigate to={PATHS.student} replace />
  }

  // Student login
  const onSubmit = async values => {
    setError('')

    try {
      await loginStudent({
        roll: values.roll.trim(),
        registration: values.registration.trim(),
        password: values.password,
      })

      // Remove temporary credentials after successful login
      sessionStorage.removeItem(
        'studentRegistrationCredentials'
      )

      const from = location.state?.from

      navigate(
        from
          ? `${from.pathname}${from.search || ''}`
          : PATHS.student,
        { replace: true }
      )
    } catch (e) {
      setError(e.message || 'Sign in failed.')
    }
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-8 md:grid-cols-[1fr_1.1fr]">

      {/* Student Portal Information */}
      <aside className="h-fit border-l-4 border-brand-700 bg-brand-50 p-6">
        <h1 className="text-2xl">
          {t('Student Portal')}
        </h1>

        {!isBn && (
          <p lang="bn" className="text-brand-700">
            শিক্ষার্থী পোর্টাল
          </p>
        )}

        <p className="mt-3 text-sm text-muted">
          {t(
            'Sign in to apply for documents, upload supporting files, follow your applications and read notifications.'
          )}
        </p>
      </aside>

      {/* Sign In Form */}
      <section aria-labelledby="signin">
        <h2 id="signin" className="mb-4 text-xl">
          {t('Sign in')}
        </h2>

        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          autoComplete="off"
          className="space-y-4 border border-line p-6"
        >

          {error && (
            <p
              role="alert"
              className="rounded-sm bg-red-50 px-3 py-2 text-sm text-danger"
            >
              {error}
            </p>
          )}

          {/* Roll Number */}
          <FormField
            label={t('Roll Number')}
            error={errors.roll?.message}
            inputProps={{
              type: 'text',
              autoComplete: 'off',
              autoCorrect: 'off',
              autoCapitalize: 'off',
              spellCheck: false,
              ...register('roll'),
            }}
          />

          {/* Registration Number */}
          <FormField
            label={t('Registration Number')}
            error={errors.registration?.message}
            inputProps={{
              type: 'text',
              autoComplete: 'off',
              autoCorrect: 'off',
              autoCapitalize: 'off',
              spellCheck: false,
              ...register('registration'),
            }}
          />

          {/* Department Dropdown */}
          <div>
            <label
              htmlFor="department"
              className="field-label"
            >
              {t('Department Name')}
            </label>

            <select
              id="department"
              className="field-input"
              defaultValue=""
            >
              <option value="" disabled>
                {t('Select your department')}
              </option>

              {DEPARTMENTS.map(department => (
                <option
                  key={department}
                  value={department}
                >
                  {department}
                </option>
              ))}
            </select>
          </div>

          {/* Password */}
          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="student-password"
                className="field-label"
              >
                {t('Password')}
              </label>

              <Link
                to={PATHS.forgotPassword}
                className="text-xs text-brand-700 hover:underline"
              >
                {t('Forgot password?')}
              </Link>
            </div>

            <div className="relative">
              <input
                id="student-password"
                type={show ? 'text' : 'password'}
                autoComplete="new-password"
                aria-invalid={!!errors.password}
                className="field-input pr-10"
                {...register('password')}
              />

              <button
                type="button"
                onClick={() => setShow(value => !value)}
                aria-label={
                  show
                    ? t('Hide password')
                    : t('Show password')
                }
                className="absolute inset-y-0 right-0 px-3 text-muted hover:text-brand-700"
              >
                {show ? (
                  <EyeOff
                    className="h-4 w-4"
                    aria-hidden="true"
                  />
                ) : (
                  <Eye
                    className="h-4 w-4"
                    aria-hidden="true"
                  />
                )}
              </button>
            </div>

            {errors.password && (
              <p
                role="alert"
                className="mt-1 text-xs text-danger"
              >
                {errors.password.message}
              </p>
            )}
          </div>

          {/* Submit Button */}
          <Button
            type="submit"
            className="w-full"
            disabled={isSubmitting}
          >
            {isSubmitting && (
              <Loader2
                className="h-4 w-4 animate-spin"
                aria-hidden="true"
              />
            )}

            {isSubmitting
              ? t('Signing in…')
              : t('Sign in')}
          </Button>
        </form>

        {/* Registration Link */}
        <p className="mt-4 text-sm text-muted">
          {t('New student?')}{' '}

          <Link
            to={PATHS.register}
            className="text-brand-700 hover:underline"
          >
            {t('Register for an account')}
          </Link>
        </p>
      </section>
    </div>
  )
}
