import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router-dom'
import { z } from 'zod'
import PageHeader from '../../components/ui/PageHeader'
import FormField from '../../components/ui/FormField'
import Button from '../../components/ui/Button'
import ActionDialog from '../../components/ui/ActionDialog'
import { useAuth } from '../../hooks/useAuth'
import { useLiveData } from '../../hooks/useLiveData'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { settingsService } from '../../services/settingsService'
import { PATHS } from '../../constants/routes'
import { useI18n } from '../../i18n/I18nContext'

const schema = z.object({
  officeName: z.string().trim().min(1, 'Required'), address: z.string().trim().min(1, 'Required'), phone: z.string().trim().min(1, 'Required'),
  email: z.string().trim().min(1, 'Required'), hours: z.string().trim().min(1, 'Required'),
  maxSizeMB: z.coerce.number().min(0.1, 'At least 0.1 MB').max(10, 'At most 10 MB'),
  maxFiles: z.coerce.number().int().min(1, 'At least 1').max(20, 'At most 20'),
})

export default function SettingsPage() {
  const { t } = useI18n()
  useDocumentTitle('Settings')
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const current = useLiveData(settingsService.get)
  const [flash, setFlash] = useState(''); const [dialog, setDialog] = useState(null)
  const { register, handleSubmit, reset, formState: { errors, isDirty } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { ...current.contact, ...current.files },
  })
  const currentKey = JSON.stringify(current)
  useEffect(() => { reset({ ...current.contact, ...current.files }) }, [currentKey, reset])

  const onSubmit = async (v) => {
    const { maxSizeMB, maxFiles, ...contact } = v
    const saved = await settingsService.save({ contact, files: { maxSizeMB, maxFiles } }, user)
    reset({ ...saved.contact, ...saved.files }); setFlash(t('Settings saved.'))
  }
  const f = (name, label, extra) => <FormField label={label} error={errors[name]?.message} inputProps={{ ...extra, ...register(name) }} />

  return (
    <section>
      <PageHeader title={t('Settings')} description={t('Public contact information and application file limits.')} />
      {flash && <p role="status" className="mb-4 border-l-4 border-ok bg-green-50 px-4 py-2 text-sm text-ok">{flash}</p>}
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="max-w-3xl space-y-8">
        <fieldset className="space-y-4 border border-line bg-white p-5"><legend className="px-1 text-base font-semibold">{t('Public contact information')}</legend>
          <p className="text-xs text-muted">{t('Shown on the Contact page and footer. Keep bracketed placeholders until verified by the university.')}</p>
          {f('officeName', 'Responsible office')}{f('address', 'Address')}{f('phone', 'Phone')}{f('email', 'Email')}{f('hours', 'Office hours')}
        </fieldset>
        <fieldset className="space-y-4 border border-line bg-white p-5"><legend className="px-1 text-base font-semibold">{t('Application file limits (demo)')}</legend>
          <div className="grid gap-4 sm:grid-cols-2">{f('maxSizeMB', 'Maximum file size (MB)', { inputMode: 'decimal' })}{f('maxFiles', 'Maximum files per application', { inputMode: 'numeric' })}</div>
        </fieldset>
        <Button type="submit" disabled={!isDirty}>{t('Save settings')}</Button>
      </form>

      <div className="mt-10 max-w-3xl border border-red-200 bg-red-50 p-5">
        <h2 className="text-base !text-danger">{t('Reset demo data')}</h2>
        <p className="mt-1 text-sm text-muted">{t('Erases every application, notice, service change, account change and audit log in this browser and restores the original demo data. You will be signed out.')}</p>
        <Button className="mt-3" variant="danger" onClick={() => setDialog({ title: t('Reset demo data'), description: t('This cannot be undone.'), tone: 'danger', confirmLabel: t('Reset everything'), onSubmit: async () => { await settingsService.resetDemo(); settingsService.apply(); await logout(); navigate(PATHS.adminLogin) } })}>{t('Reset demo data')}</Button>
      </div>
      <ActionDialog config={dialog} onClose={() => setDialog(null)} />
    </section>
  )
}
