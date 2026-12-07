import { FILE_RULES } from '../constants/applicationConfig'
import { formatFileSize, makeId } from './format'

const extOf = (name) => (name.includes('.') ? name.split('.').pop().toLowerCase() : '')
export const allowedLabels = () => FILE_RULES.types.map((t) => t.label).join(', ')

/** Validate one file's metadata. Returns an error string or null. */
export function checkFileMeta({ name, size, type }) {
  const rule = FILE_RULES.types.find((t) => t.extensions.includes(extOf(name)))
  if (!rule) return `“${name}” has an unsupported file type. Accepted: ${allowedLabels()}.`
  if (!type || !rule.mime.includes(type)) return `“${name}” content does not match its extension (${type || 'unknown type'}).`
  if (size === 0) return `“${name}” is empty.`
  if (size > FILE_RULES.maxSizeBytes) return `“${name}” is ${formatFileSize(size)}; the maximum is ${formatFileSize(FILE_RULES.maxSizeBytes)}.`
  return null
}

/** Split a FileList into accepted metadata records and rejected { name, reason } entries. */
export function validateSelection(files, existing) {
  const accepted = []
  const rejected = []
  for (const f of files) {
    const meta = { name: f.name, size: f.size, type: f.type }
    const problem = checkFileMeta(meta)
    const dup = [...existing, ...accepted].some((e) => e.name === f.name && e.size === f.size)
    if (problem) rejected.push({ name: f.name, reason: problem })
    else if (dup) rejected.push({ name: f.name, reason: `“${f.name}” is already attached.` })
    else if (existing.length + accepted.length >= FILE_RULES.maxFiles) rejected.push({ name: f.name, reason: `“${f.name}” was not added: at most ${FILE_RULES.maxFiles} files are allowed.` })
    else accepted.push({ id: makeId('file'), ...meta, kind: '', addedAt: new Date().toISOString() }) // metadata only — content is never stored
  }
  return { accepted, rejected }
}
