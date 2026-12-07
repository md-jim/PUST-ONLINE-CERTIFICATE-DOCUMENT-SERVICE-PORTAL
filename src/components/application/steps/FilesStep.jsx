import { useFormContext } from 'react-hook-form'
import FileUploader from '../FileUploader'

export default function FilesStep() {
  const { watch, setValue, formState: { errors } } = useFormContext()
  const files = watch('files') ?? []
  const err = errors.files?.message ?? errors.files?.root?.message ?? (Array.isArray(errors.files) ? errors.files.find(Boolean)?.message : undefined)
  return <FileUploader files={files} error={err} onChange={(next) => setValue('files', next, { shouldDirty: true, shouldValidate: !!errors.files })} />
}
