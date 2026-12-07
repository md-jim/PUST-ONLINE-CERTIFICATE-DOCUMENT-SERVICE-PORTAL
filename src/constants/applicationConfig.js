// CONFIGURATION for the application wizard.
// Every value here is a DEMO default. Fees, file limits, quantity rules and office
// routing are NOT official PUST policy — replace once confirmed by the university.

export const WIZARD_STEPS = [
  { id: 'personal', label: 'Personal', title: 'Personal Information' },
  { id: 'academic', label: 'Academic', title: 'Academic Information' },
  { id: 'documents', label: 'Documents', title: 'Document Selection' },
  { id: 'files', label: 'Supporting Files', title: 'Supporting Documents' },
  { id: 'review', label: 'Review', title: 'Review & Declaration' },
  { id: 'submit', label: 'Submission', title: 'Submission' },
]
export const REVIEW_STEP = 4
export const SUBMIT_STEP = 5

export const CURRENCY = 'BDT'
export const MAX_SERVICES = 5
export const MAX_QUANTITY = 5
/** Categories where a student may request several copies. */
export const QUANTITY_CATEGORIES = ['academic', 'student']
export const quantityAllowed = (service) => QUANTITY_CATEGORIES.includes(service.category)

export const FILE_RULES = {
  maxSizeBytes: 2 * 1024 * 1024,
  maxFiles: 10,
  minFiles: 1,
  types: [
    { label: 'PDF', extensions: ['pdf'], mime: ['application/pdf'] },
    { label: 'JPG', extensions: ['jpg', 'jpeg'], mime: ['image/jpeg'] },
    { label: 'PNG', extensions: ['png'], mime: ['image/png'] },
  ],
}
export const ACCEPT_ATTR = FILE_RULES.types.flatMap((t) => t.extensions.map((e) => `.${e}`)).join(',')

export const SUPPORTING_KINDS = [
  { value: '', label: 'Select type (optional)' },
  { value: 'id', label: 'Student ID / identity document' },
  { value: 'academic', label: 'Academic document' },
  { value: 'payment', label: 'Payment receipt' },
  { value: 'other', label: 'Other' },
]

/** Which office handles a request, by the first selected service's category. */
export const OFFICE_ROUTING = {
  academic: 'office-exam',
  student: 'office-registrar',
  special: 'office-registrar',
  management: 'office-accounts',
}
