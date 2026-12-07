
import { useId } from 'react'
import { useI18n } from '../../i18n/I18nContext'

/**
 * Label + input/textarea + error.
 * Spread react-hook-form register() into inputProps.
 */
export default function FormField({
  label,
  error,
  hint,
  as: Tag = 'input',
  inputProps = {},
  children,
}) {
  const { t } = useI18n()
  const id = useId()

  const {
    id: customId,
    className,
    ...restInputProps
  } = inputProps

  const fieldId = customId || id

  return (
    <div>
      <label htmlFor={fieldId} className="field-label">
        {typeof label === 'string' ? t(label) : label}
      </label>

      <Tag
        {...restInputProps}
        id={fieldId}
        className={`field-input ${className || ''}`}
        aria-invalid={!!error}
        aria-describedby={
          error
            ? `${fieldId}-e`
            : hint
              ? `${fieldId}-h`
              : undefined
        }
      >
        {children}
      </Tag>

      {hint && !error && (
        <p
          id={`${fieldId}-h`}
          className="mt-1 text-xs text-muted"
        >
          {t(hint)}
        </p>
      )}

      {error && (
        <p
          id={`${fieldId}-e`}
          role="alert"
          className="mt-1 text-xs text-danger"
        >
          {t(error)}
        </p>
      )}
    </div>
  )
}
