
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { CheckCircle2, Loader2 } from 'lucide-react'

import PageIntro from '../../components/public/PageIntro'
import FormField from '../../components/ui/FormField'
import Button from '../../components/ui/Button'

import { apiFetch } from '../../api/client'
import { registerSchema } from '../../validation/authSchema'
import { studentService } from '../../services/studentService'

import { useAuth } from '../../hooks/useAuth'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

import { ROLES } from '../../constants/roles'
import { PATHS } from '../../constants/routes'
import { tr } from '../../i18n/translate'
import { useI18n } from '../../i18n/I18nContext'

const EMPTY = {
  name: '',
  roll: '',
  registration: '',
  departmentId: '',
  degree: '',
  session: '',
  email: '',
  mobile: '',
  password: '',
  confirmPassword: '',
}

export default function RegisterPage() {
  const { t } = useI18n()

  useDocumentTitle('Student Registration')

  const { user } = useAuth()
  const navigate = useNavigate()

  const [departments, setDepartments] = useState([])
  const [departmentsLoading, setDepartmentsLoading] = useState(true)
  const [departmentsError, setDepartmentsError] = useState('')

  const [error, setError] = useState('')
  const [created, setCreated] = useState(null)
  const [countdown, setCountdown] = useState(5)

  // Load departments
  useEffect(() => {
    let active = true

    const loadDepartments = async () => {
      setDepartmentsLoading(true)
      setDepartmentsError('')

      try {
        const response = await apiFetch('/departments')

        if (!Array.isArray(response?.items)) {
          throw new Error(
            'Invalid department data received from server.'
          )
        }

        if (active) {
          setDepartments(response.items)
        }
      } catch (err) {
        if (active) {
          setDepartments([])
          setDepartmentsError(
            err.message || 'Unable to load departments.'
          )
        }
      } finally {
        if (active) {
          setDepartmentsLoading(false)
        }
      }
    }

    loadDepartments()

    return () => {
      active = false
    }
  }, [])

  // Registration success: redirect after 5 seconds
  useEffect(() => {
    if (!created) return

    const redirectTimer = setTimeout(() => {
      navigate(PATHS.login, { replace: true })
    }, 5000)

    const countdownTimer = setInterval(() => {
      setCountdown(previous => Math.max(previous - 1, 0))
    }, 1000)

    return () => {
      clearTimeout(redirectTimer)
      clearInterval(countdownTimer)
    }
  }, [created, navigate])

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: EMPTY,
  })

  if (user?.role === ROLES.STUDENT) {
    return <Navigate to={PATHS.student} replace />
  }

  const onSubmit = async ({ confirmPassword, ...values }) => {
    setError('')

    const selectedDepartment = departments.find(
      department =>
        String(department.id) === String(values.departmentId)
    )

    if (!selectedDepartment) {
      setError('Please select a valid department.')
      return
    }

    try {
      // Create student account
      const student = await studentService.register({
        ...values,
        fatherName: '',
        motherName: '',
      })

      // Save login credentials for automatic form filling
      const loginCredentials = {
        roll: String(values.roll).trim(),
        registration: String(values.registration).trim(),
        password: values.password,
      }

      sessionStorage.setItem(
        'studentRegistrationCredentials',
        JSON.stringify(loginCredentials)
      )

      // Show success page
      setCountdown(5)

      setCreated({
        roll: student?.roll || values.roll,
        registration:
          student?.registration || values.registration,
      })

    } catch (err) {
      setError(
        err.message || 'Registration failed. Please try again.'
      )
    }
  }

  // Registration success page
  if (created) {
    return (
      <div className="mx-auto max-w-xl">
        <div
          role="status"
          className="border border-green-200 bg-green-50 p-6"
        >
          <CheckCircle2
            className="h-8 w-8 text-ok"
            aria-hidden="true"
          />

          <h1 className="mt-2 text-xl font-semibold">
            Registration Successfully!
          </h1>

          <p className="mt-2 text-sm text-muted">
            Your account has been created successfully.
          </p>

          <dl className="mt-3 space-y-1 text-sm">
            <div>
              {t('Roll Number')}: <b>{created.roll}</b>
            </div>

            <div>
              {t('Registration Number')}:{' '}
              <b>{created.registration}</b>
            </div>
          </dl>

          <p className="mt-4 text-sm text-muted">
            Redirecting to Student Sign In in{' '}
            <strong>{countdown}</strong> seconds...
          </p>

          <Button
            className="mt-4"
            onClick={() =>
              navigate(PATHS.login, { replace: true })
            }
          >
            {t('Go to sign in')}
          </Button>
        </div>
      </div>
    )
  }

  // Registration form
  return (
    <div className="mx-auto max-w-3xl">

      <PageIntro
        title="Student Registration"
        titleBn="শিক্ষার্থী নিবন্ধন"
        description="Create a student portal account to apply for documents and track your applications."
      />

      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        autoComplete="off"
        className="space-y-5 border border-line bg-white p-4 sm:p-6"
      >

        {error && (
          <p
            role="alert"
            className="rounded-sm bg-red-50 px-3 py-2 text-sm text-danger"
          >
            {error}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">

          <FormField
            label="Full name"
            error={errors.name?.message}
            inputProps={{
              autoComplete: 'off',
              ...register('name'),
            }}
          />

          <FormField
            label="Email"
            error={errors.email?.message}
            inputProps={{
              type: 'email',
              autoComplete: 'off',
              ...register('email'),
            }}
          />

          <FormField
            label="Roll number"
            error={errors.roll?.message}
            inputProps={{
              autoComplete: 'off',
              ...register('roll'),
            }}
          />

          <FormField
            label="Registration number"
            error={errors.registration?.message}
            inputProps={{
              autoComplete: 'off',
              ...register('registration'),
            }}
          />

          {/* Department */}
          <div>
            <label
              htmlFor="departmentId"
              className="field-label"
            >
              {t('Department')}
            </label>

            <select
              id="departmentId"
              className="field-input"
              defaultValue=""
              disabled={
                departmentsLoading || !!departmentsError
              }
              autoComplete="off"
              {...register('departmentId')}
              aria-invalid={!!errors.departmentId}
            >
              <option value="">
                {departmentsLoading
                  ? 'Loading departments...'
                  : 'Select department...'}
              </option>

              {departments.map(department => (
                <option
                  key={department.id}
                  value={department.id}
                >
                  {tr(department.name)}
                </option>
              ))}
            </select>

            {departmentsLoading && (
              <p className="mt-1 text-xs text-muted">
                Loading departments from database...
              </p>
            )}

            {departmentsError && (
              <p
                role="alert"
                className="mt-1 text-xs text-danger"
              >
                {departmentsError}
              </p>
            )}

            {!departmentsLoading && !departmentsError && (
              <p className="mt-1 text-xs text-muted">
                {departments.length} departments available
              </p>
            )}

            {errors.departmentId && (
              <p
                role="alert"
                className="mt-1 text-xs text-danger"
              >
                {errors.departmentId.message}
              </p>
            )}
          </div>

          <FormField
            label="Degree"
            error={errors.degree?.message}
            inputProps={{
              autoComplete: 'off',
              ...register('degree'),
            }}
          />

          <FormField
            label="Session"
            error={errors.session?.message}
            hint="e.g. 2020-21"
            inputProps={{
              autoComplete: 'off',
              ...register('session'),
            }}
          />

          <FormField
            label="Mobile number"
            error={errors.mobile?.message}
            hint="01XXXXXXXXX"
            inputProps={{
              type: 'tel',
              autoComplete: 'off',
              ...register('mobile'),
            }}
          />

          <FormField
            label="Password"
            error={errors.password?.message}
            hint="At least 6 characters"
            inputProps={{
              type: 'password',
              autoComplete: 'new-password',
              ...register('password'),
            }}
          />

          <FormField
            label="Confirm password"
            error={errors.confirmPassword?.message}
            inputProps={{
              type: 'password',
              autoComplete: 'new-password',
              ...register('confirmPassword'),
            }}
          />

        </div>

        <div className="flex flex-wrap items-center gap-3">

          <Button
            type="submit"
            disabled={
              isSubmitting ||
              departmentsLoading ||
              !!departmentsError ||
              departments.length === 0
            }
          >
            {isSubmitting ? (
              <Loader2
                className="h-4 w-4 animate-spin"
                aria-hidden="true"
              />
            ) : null}

            {t('Create account')}
          </Button>

          <span className="text-sm text-muted">
            {t('Already registered?')}{' '}

            <Link
              to={PATHS.login}
              className="text-brand-700 hover:underline"
            >
              {t('Sign in')}
            </Link>
          </span>

        </div>
      </form>
    </div>
  )
}
