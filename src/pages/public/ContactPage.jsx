import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import PageIntro from '../../components/public/PageIntro'
import ContactInfo from '../../components/public/ContactInfo'
import FormField from '../../components/ui/FormField'
import Button from '../../components/ui/Button'
import { contactSchema } from '../../validation/publicSchemas'
import { contactService } from '../../services/contactService'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useI18n } from '../../i18n/I18nContext'

export default function ContactPage() {
  const { t } = useI18n()
  useDocumentTitle('Contact Us')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(contactSchema) })

  const onSubmit = async (values) => {
    setError('')
    try {
      await contactService.submit(values)
      reset()
      setSent(true)
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <>
      <PageIntro title={t('Contact Us')} titleBn="যোগাযোগ" description={t('Send a question about the portal or your application.')} />
      <div className="grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="info"><h2 id="info" className="mb-3 text-lg">{t('Office information')}</h2><ContactInfo /></section>
        <section aria-labelledby="form">
          <h2 id="form" className="mb-3 text-lg">{t('Send a message')}</h2>
          {sent && <p role="status" className="mb-4 rounded-sm bg-green-50 px-3 py-2 text-sm text-ok">{t('Message sent successfully.')}</p>}
          {error && <p role="alert" className="mb-4 rounded-sm bg-red-50 px-3 py-2 text-sm text-danger">{error}</p>}
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4 border border-line p-5">
            <FormField label={t('Name')} error={errors.name?.message} inputProps={{ autoComplete: 'name', ...register('name') }} />
            <FormField label={t('Email')} error={errors.email?.message} inputProps={{ type: 'email', autoComplete: 'email', ...register('email') }} />
            <FormField label={t('Subject')} error={errors.subject?.message} inputProps={register('subject')} />
            <FormField label={t('Message')} as="textarea" error={errors.message?.message} inputProps={{ rows: 5, ...register('message') }} />
            <Button type="submit" disabled={isSubmitting}>{t('Send message')}</Button>
          </form>
        </section>
      </div>
    </>
  )
}
