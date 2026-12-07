
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FormProvider, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, ArrowRight, Loader2, Save } from 'lucide-react'

import Button from '../ui/Button'
import StepProgress from './StepProgress'
import ConfirmationScreen from './ConfirmationScreen'
import PersonalStep from './steps/PersonalStep'
import AcademicStep from './steps/AcademicStep'
import DocumentsStep from './steps/DocumentsStep'
import FilesStep from './steps/FilesStep'
import ReviewStep from './steps/ReviewStep'
import PaymentInformation from '../student/PaymentInformation'

import { buildInitialValues, lockedFlags, mergeDraft } from './wizardHelpers'
import { STEP_SCHEMAS, collectIssues } from '../../validation/applicationSchemas'
import { REVIEW_STEP, SUBMIT_STEP, WIZARD_STEPS } from '../../constants/applicationConfig'
import { draftService } from '../../services/draftService'
import { submissionService } from '../../services/submissionService'
import { feeService } from '../../services/feeService'
import { useAuth } from '../../hooks/useAuth'
import { useNotifications } from '../../context/NotificationContext'
import { formatTime } from '../../utils/format'
import { useI18n } from '../../i18n/I18nContext'

export default function ApplicationWizard({
  profile,
  draft,
  presetSlug,
  transactionId = '',
  setTransactionId = () => {},
  paymentAmount = null,
  bkashNumber = '',
}) {
  const { t, n } = useI18n()
  const { user } = useAuth()
  const { refetch: refreshNotifications } = useNotifications()

  const locked = useMemo(() => lockedFlags(profile), [profile])

  const fresh = useMemo(
    () => buildInitialValues(profile, presetSlug),
    [profile, presetSlug]
  )

  // Restore saved draft or create fresh form values.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const initial = useMemo(
    () => (draft ? mergeDraft(fresh, draft.values, locked, presetSlug) : fresh),
    []
  )

  const [step, setStep] = useState(
    draft ? Math.min(draft.step ?? 0, REVIEW_STEP) : 0
  )

  const [returnTo, setReturnTo] = useState(null)
  const [issues, setIssues] = useState([])
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(null)

  const [draftMeta, setDraftMeta] = useState({
    restored: !!draft,
    savedAt: draft?.updatedAt ?? null,
  })

  const [confirmDiscard, setConfirmDiscard] = useState(false)

  const stepRef = useRef(step)
  stepRef.current = step

  const doneRef = useRef(false)
  const pauseRef = useRef(false)
  const submittingRef = useRef(false)
  const headingRef = useRef(null)
  const mounted = useRef(false)

  // Validate the currently selected wizard step.
  const resolver = useCallback(
    (v, c, o) =>
      zodResolver(
        STEP_SCHEMAS[Math.min(stepRef.current, REVIEW_STEP)]
      )(v, c, o),
    []
  )

  const form = useForm({
    defaultValues: initial,
    resolver,
    mode: 'onTouched',
  })

  // Watch selected documents and calculate the fee.
  const selectedItems = useWatch({
    control: form.control,
    name: 'items',
  })

  const paymentTotal = useMemo(
    () => feeService.total(selectedItems ?? []),
    [selectedItems]
  )

  const calculatedPaymentAmount = paymentTotal.known
    ? paymentTotal.amount
    : null

  // Save draft.
  const saveDraft = useCallback(
    async (stepOverride) => {
      if (doneRef.current) return

      try {
        const savedAt = await draftService.save(user.id, {
          values: form.getValues(),
          step: stepOverride ?? stepRef.current,
        })

        setDraftMeta((m) => ({ ...m, savedAt }))
      } catch {
        // Ignore temporary autosave errors.
      }
    },
    [form, user.id]
  )

  // Autosave when form values change.
  useEffect(() => {
    let timer

    const sub = form.watch(() => {
      if (pauseRef.current || doneRef.current) return

      clearTimeout(timer)
      timer = setTimeout(() => saveDraft(), 600)
    })

    return () => {
      sub.unsubscribe()
      clearTimeout(timer)
    }
  }, [form, saveDraft])

  // Focus the step heading after navigation.
  useEffect(() => {
    if (mounted.current) {
      headingRef.current?.focus()
    }

    mounted.current = true
  }, [step])

  const goTo = (nextStep) => {
    setStep(nextStep)
    saveDraft(nextStep)
  }

  const focusFirstError = () => {
    setTimeout(() => {
      (
        document.querySelector('[aria-invalid="true"]') ??
        headingRef.current
      )?.focus()
    }, 0)
  }

  const next = async () => {
    setIssues([])

    if (!(await form.trigger())) {
      return focusFirstError()
    }

    const target = returnTo ?? step + 1

    setReturnTo(null)
    goTo(target)
  }

  const prev = () => {
    setIssues([])
    goTo(step - 1)
  }

  const editStep = (targetStep) => {
    setReturnTo(REVIEW_STEP)
    setIssues([])
    goTo(targetStep)
  }

  // Submit application with bKash payment information.
  const submit = async () => {
    if (submittingRef.current) return

    setSubmitError('')
    setIssues([])

    // Exactly one document per application.
    const values = form.getValues()
    const items = values.items ?? []

    if (items.length !== 1) {
      setSubmitError('Please select exactly one document service.')
      return
    }

    if (Number(items[0].quantity) !== 1) {
      setSubmitError('Only one document is allowed per application.')
      return
    }

    // Validate Transaction ID.
    const txnId = transactionId.trim()

    if (!txnId) {
      setSubmitError(
        'Please enter your bKash Transaction ID before submitting.'
      )
      return
    }

    if (txnId.length < 5 || txnId.length > 120) {
      setSubmitError('Please enter a valid Transaction ID.')
      return
    }

    const declarationOk = await form.trigger()

    const others = collectIssues(form.getValues()).issues.filter(
      (i) => i.step !== REVIEW_STEP
    )

    if (!declarationOk || others.length) {
      setIssues(others)
      return focusFirstError()
    }

    submittingRef.current = true
    setSubmitting(true)

    try {
      const app = await submissionService.submit(user.id, {
        ...form.getValues(),
        payment: {
          paymentMethod: 'bkash',
          transactionId: txnId,
        },
      })

      doneRef.current = true
      setSubmitted(app)
      setStep(SUBMIT_STEP)
      setDraftMeta({ restored: false, savedAt: null })

      refreshNotifications()
    } catch (e) {
      setSubmitError(
        e.message ||
          t('Submission failed. Your draft is kept — please try again.')
      )
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  // Discard saved draft.
  const discardDraft = () => {
    pauseRef.current = true
    draftService.clear(user.id)

    form.reset(buildInitialValues(profile, null))

    setStep(0)
    setReturnTo(null)
    setIssues([])
    setConfirmDiscard(false)
    setTransactionId('')

    setDraftMeta({
      restored: false,
      savedAt: null,
    })

    setTimeout(() => {
      pauseRef.current = false
      draftService.clear(user.id)
    }, 800)
  }

  // Start another application.
  const startAnother = () => {
    doneRef.current = false

    form.reset(buildInitialValues(profile, null))

    setSubmitted(null)
    setStep(0)
    setReturnTo(null)
    setIssues([])
    setTransactionId('')
    setSubmitError('')
  }

  if (submitted) {
    return (
      <>
        <StepProgress
          steps={WIZARD_STEPS}
          current={SUBMIT_STEP}
          locked
        />

        <ConfirmationScreen
          application={submitted}
          onNew={startAnother}
        />
      </>
    )
  }

  const meta = WIZARD_STEPS[step]
  const isReview = step === REVIEW_STEP

  const saveLabel =
    returnTo !== null
      ? t('Save & return to review')
      : t('Next')

  return (
    <FormProvider {...form}>
      <StepProgress
        steps={WIZARD_STEPS}
        current={step}
        onSelect={(nextStep) => {
          setReturnTo(null)
          setIssues([])
          goTo(nextStep)
        }}
      />

      {draftMeta.restored && (
        <div
          role="status"
          className="mb-4 flex flex-wrap items-center justify-between gap-2 border border-brand-200 bg-brand-50 px-4 py-2 text-sm text-brand-900"
        >
          <span>
            {draftMeta.savedAt
              ? t(
                  'Your saved draft was restored (last saved {0}). File contents are not kept — only file names.',
                  [formatTime(draftMeta.savedAt)]
                )
              : t(
                  'Your saved draft was restored. File contents are not kept — only file names.'
                )}
          </span>

          {confirmDiscard ? (
            <span className="flex items-center gap-2">
              {t('Discard draft?')}

              <Button
                size="sm"
                variant="danger"
                onClick={discardDraft}
              >
                {t('Yes, discard')}
              </Button>

              <Button
                size="sm"
                variant="ghost"
                onClick={() => setConfirmDiscard(false)}
              >
                {t('Keep')}
              </Button>
            </span>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setConfirmDiscard(true)}
            >
              {t('Discard draft')}
            </Button>
          )}
        </div>
      )}

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          isReview ? submit() : next()
        }}
        aria-labelledby="step-title"
      >
        <div className="border border-line bg-white p-4 sm:p-6">
          <h2
            id="step-title"
            ref={headingRef}
            tabIndex={-1}
            className="mb-5 text-xl outline-none"
          >
            <span className="text-muted">
              {t('Step {0}:', [n(step + 1)])}{' '}
            </span>

            {t(meta.title)}
          </h2>

          {step === 0 && <PersonalStep locked={locked.personal} />}

          {step === 1 && <AcademicStep locked={locked.academic} />}

          {step === 2 && <DocumentsStep />}

          {step === 3 && <FilesStep />}

          {step === REVIEW_STEP && (
            <>
              <ReviewStep
                onEdit={editStep}
                issues={issues}
              />

              {/* bKash Payment Information */}
              <div className="mt-8 border-t border-line pt-6">
                <PaymentInformation
                  amount={calculatedPaymentAmount}
                  bkashNumber={bkashNumber}
                  transactionId={transactionId}
                  onTransactionIdChange={setTransactionId}
                />

                {!paymentTotal.known && (
                  <p className="mt-3 text-sm text-danger">
                    The fee for this document is not configured.
                    Please contact the Accounts Office before submitting.
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        {submitError && (
          <p
            role="alert"
            className="mt-4 border-l-4 border-danger bg-red-50 px-3 py-2 text-sm text-danger"
          >
            {submitError}
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {step > 0 && (
              <Button
                variant="outline"
                onClick={prev}
              >
                <ArrowLeft
                  className="h-4 w-4"
                  aria-hidden="true"
                />
                {t('Previous')}
              </Button>
            )}

            <Button
              variant="ghost"
              onClick={() => saveDraft()}
            >
              <Save
                className="h-4 w-4"
                aria-hidden="true"
              />
              {t('Save draft')}
            </Button>

            <span
              aria-live="polite"
              className="text-xs text-muted"
            >
              {draftMeta.savedAt
                ? t('Draft saved at {0}', [
                    formatTime(draftMeta.savedAt),
                  ])
                : ''}
            </span>
          </div>

          {isReview ? (
            <Button
              type="submit"
              size="lg"
              disabled={
                submitting ||
                !transactionId.trim() ||
                !paymentTotal.known
              }
            >
              {submitting && (
                <Loader2
                  className="h-4 w-4 animate-spin"
                  aria-hidden="true"
                />
              )}

              {submitting
                ? t('Submitting…')
                : t('Submit application')}
            </Button>
          ) : (
            <Button type="submit">
              {saveLabel}

              <ArrowRight
                className="h-4 w-4"
                aria-hidden="true"
              />
            </Button>
          )}
        </div>
      </form>
    </FormProvider>
  )
}
