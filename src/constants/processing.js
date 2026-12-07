// Document-processing sub-status used by Office Officers (separate from the application status).
export const PROCESSING_STATUS = [
  { value: 'not_started', label: 'Not started' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'on_hold', label: 'On hold' },
  { value: 'prepared', label: 'Prepared' },
  { value: 'ready', label: 'Ready for hand-over' },
]
export const processingLabel = (v) => PROCESSING_STATUS.find((p) => p.value === v)?.label ?? '—'
