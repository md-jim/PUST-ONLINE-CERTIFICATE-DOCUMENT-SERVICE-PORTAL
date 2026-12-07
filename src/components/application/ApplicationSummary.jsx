
import { useEffect, useState } from 'react'
import { Download, Eye, Pencil, X } from 'lucide-react'
import FeeText from './FeeText'
import { feeService } from '../../services/feeService'
import { departmentName, facultyName } from '../../utils/lookups'
import { formatFileSize } from '../../utils/format'
import { getServiceBySlug } from '../../services/serviceCatalog'
import { SUPPORTING_KINDS } from '../../constants/applicationConfig'
import { useI18n } from '../../i18n/I18nContext'
import { getAccessToken } from '../../api/client'

function SupportingFile({ file }) {
  const { t } = useI18n()
  const [previewUrl, setPreviewUrl] = useState('')
  const [loading, setLoading] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const fetchFile = async () => {
    if (!file?.id) {
      throw new Error('File ID is missing.')
    }

    const token = getAccessToken()

    const response = await fetch(
      `/api/v1/files/${encodeURIComponent(file.id)}`,
      {
        headers: token
          ? { Authorization: `Bearer ${token}` }
          : {},
        credentials: 'include',
      }
    )

    if (!response.ok) {
      throw new Error(`Could not access file (${response.status}).`)
    }

    return response.blob()
  }

  const isImage =
    /^image\//i.test(file?.type || '') ||
    /\.(jpg|jpeg|png|gif|webp)$/i.test(file?.name || '')

  const isPDF =
    /^application\/pdf$/i.test(file?.type || '') ||
    /\.pdf$/i.test(file?.name || '')

  const handlePreview = async () => {
    setLoading('preview')
    setError('')

    try {
      const blob = await fetchFile()
      const url = URL.createObjectURL(blob)

      setPreviewUrl((oldUrl) => {
        if (oldUrl) URL.revokeObjectURL(oldUrl)
        return url
      })
    } catch (err) {
      setError(err.message || 'Unable to open file.')
    } finally {
      setLoading('')
    }
  }

  const handleDownload = async () => {
    setLoading('download')
    setError('')

    try {
      const blob = await fetchFile()
      const url = URL.createObjectURL(blob)

      const link = document.createElement('a')
      link.href = url
      link.download = file?.name || 'document'

      document.body.appendChild(link)
      link.click()
      link.remove()

      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err) {
      setError(err.message || 'Unable to download file.')
    } finally {
      setLoading('')
    }
  }

  return (
    <>
      <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="break-all font-medium">
            {file?.name || 'Unnamed document'}
          </p>

          <p className="text-xs text-muted">
            {t(
              SUPPORTING_KINDS.find(
                (k) => k.value === file?.kind
              )?.label ?? 'Type not specified'
            )}
            {' · '}
            {formatFileSize(file?.size)}
          </p>

          {error && (
            <p className="mt-1 text-xs text-red-600" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          {(isImage || isPDF) && (
            <button
              type="button"
              onClick={handlePreview}
              disabled={Boolean(loading)}
              className="inline-flex items-center gap-1 rounded border border-line px-3 py-1.5 text-sm font-medium hover:bg-surface disabled:opacity-50"
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
              {loading === 'preview' ? t('Loading...') : t('View')}
            </button>
          )}

          <button
            type="button"
            onClick={handleDownload}
            disabled={Boolean(loading)}
            className="inline-flex items-center gap-1 rounded bg-brand-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-800 disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {loading === 'download'
              ? t('Loading...')
              : t('Download')}
          </button>
        </div>
      </li>

      {previewUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={file?.name || 'Document preview'}
        >
          <div className="flex max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-lg bg-white shadow-xl">
            <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
              <p className="truncate font-medium">
                {file?.name}
              </p>

              <button
                type="button"
                onClick={() => setPreviewUrl('')}
                className="rounded p-1 hover:bg-surface"
                aria-label={t('Close')}
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-auto bg-slate-100 p-2">
              {isImage ? (
                <img
                  src={previewUrl}
                  alt={file?.name || 'Uploaded document'}
                  className="mx-auto max-h-[75vh] max-w-full object-contain"
                />
              ) : (
                <iframe
                  title={file?.name || 'PDF preview'}
                  src={previewUrl}
                  className="h-[75vh] w-full bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function Section({ title, step, onEdit, children }) {
  const { t } = useI18n()

  return (
    <section
      className="border border-line bg-white"
      aria-label={title}
    >
      <div className="flex items-center justify-between border-b border-line bg-surface px-4 py-2">
        <h3 className="text-base">{title}</h3>

        {onEdit && (
          <button
            type="button"
            onClick={() => onEdit(step)}
            className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            {t('Edit')}
            <span className="sr-only"> {title}</span>
          </button>
        )}
      </div>

      <div className="p-4">{children}</div>
    </section>
  )
}

function Dl({ rows }) {
  const { t } = useI18n()

  return (
    <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt className="text-muted">{t(k)}</dt>
          <dd className="font-medium">
            {typeof v === 'string' && v ? t(v) : v || '—'}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** Read-only view of applicant, academic, items and files. */
export default function ApplicationSummary({
  personal = {},
  academic = {},
  items = [],
  files = [],
  onEdit,
}) {
  const { t, isBn } = useI18n()
  const total = feeService.total(items)

  return (
    <div className="space-y-4">
      <Section
        title={t('Personal information')}
        step={0}
        onEdit={onEdit}
      >
        <Dl
          rows={[
            ['Full name', personal.fullName],
            ['Roll number', personal.roll],
            ['Registration number', personal.registration],
            ["Father's name", personal.fatherName],
            ["Mother's name", personal.motherName],
            ['Mobile number', personal.mobile],
            ['Email', personal.email],
          ]}
        />
      </Section>

      <Section
        title={t('Academic information')}
        step={1}
        onEdit={onEdit}
      >
        <Dl
          rows={[
            ['Faculty', facultyName(academic.facultyId)],
            ['Department', departmentName(academic.departmentId)],
            ['Degree', academic.degree],
            ['Session', academic.session],
            ['Examination year', academic.examYear],
            ['Passing year', academic.passingYear],
          ]}
        />
      </Section>

      <Section
        title={t('Requested documents')}
        step={2}
        onEdit={onEdit}
      >
        <div className="relative overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-muted">
              <tr>
                <th className="py-1 pr-3 font-medium">{t('Document')}</th>
                <th className="py-1 pr-3 font-medium">{t('Qty')}</th>
                <th className="py-1 pr-3 font-medium">{t('Unit fee')}</th>
                <th className="py-1 font-medium">{t('Subtotal')}</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-line">
              {items.map((it, index) => {
                const svc = getServiceBySlug(it.serviceSlug)
                const unit = feeService.unitFee(it)

                return (
                  <tr key={it.id || it.serviceSlug || index}>
                    <td className="py-2 pr-3">
                      {isBn
                        ? (it.serviceNameBn ?? svc?.bn ?? it.serviceName)
                        : (it.serviceName ?? svc?.en)}

                      <span
                        lang={isBn ? 'en' : 'bn'}
                        className="block text-xs text-brand-700"
                      >
                        {isBn
                          ? (it.serviceName ?? svc?.en)
                          : (it.serviceNameBn ?? svc?.bn)}
                      </span>
                    </td>

                    <td className="py-2 pr-3">{it.quantity}</td>

                    <td className="py-2 pr-3">
                      <FeeText
                        amount={unit}
                        currency={total.currency}
                      />
                    </td>

                    <td className="py-2">
                      <FeeText
                        amount={
                          unit === null
                            ? null
                            : unit * it.quantity
                        }
                        currency={total.currency}
                      />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <p className="mt-3 border-t border-line pt-3 text-sm">
          {t('Total fee:')}{' '}
          <FeeText
            amount={total.known ? total.amount : null}
            currency={total.currency}
          />
        </p>

        {!total.known && (
          <p className="text-xs text-muted">
            {t('The total will be shown once the university confirms the fees.')}
          </p>
        )}
      </Section>

      <Section
        title={t('Supporting documents')}
        step={3}
        onEdit={onEdit}
      >
        {!files.length ? (
          <p className="text-sm text-muted">
            {t('No files attached.')}
          </p>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {files.map((file, index) => (
              <SupportingFile
                key={file.id || index}
                file={file}
              />
            ))}
          </ul>
        )}
      </Section>
    </div>
  )
}
