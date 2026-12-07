
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import PageHeader from '../../components/ui/PageHeader'
import ApplicationWizard from '../../components/application/ApplicationWizard'
import { QueryBoundary } from '../../components/ui/States'

import { useAuth } from '../../hooks/useAuth'
import { useAsyncData } from '../../hooks/useAsyncData'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

import { studentService } from '../../services/studentService'
import { draftService } from '../../services/draftService'
import { useI18n } from '../../i18n/I18nContext'

export default function ApplyPage() {
  const { t } = useI18n()

  useDocumentTitle('Apply for Document')

  const { user } = useAuth()
  const [params] = useSearchParams()
  const preset = params.get('service')

  const [transactionId, setTransactionId] = useState('')

  const paymentAmount = 1200
  const bkashNumber = '01744123456'

  const query = useAsyncData(async () => {
    const [profile, draft] = await Promise.all([
      studentService.fetchProfile(user.id),
      draftService.fetch(user.id),
    ])

    return { profile, draft }
  }, [user.id, preset])

  return (
    <section>
      <PageHeader
        title={t('Apply for Document')}
        description={t(
          'Complete the steps below. Your progress is saved automatically as a draft.'
        )}
      />

      <QueryBoundary
        query={query}
        loadingLabel="Preparing your application…"
      >
        {({ profile, draft }) => (
          <ApplicationWizard
            profile={profile}
            draft={draft}
            presetSlug={preset}
            transactionId={transactionId}
            setTransactionId={setTransactionId}
            paymentAmount={paymentAmount}
            bkashNumber={bkashNumber}
          />
        )}
      </QueryBoundary>
    </section>
  )
}
