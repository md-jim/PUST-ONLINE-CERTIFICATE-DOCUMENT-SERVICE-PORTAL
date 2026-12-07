// Catalogue of workflow stages. Which stages a service uses is configurable (Workflow Management).
export const STAGE_CATALOG = [
  { id: 'submission', label: 'Student Submission', labelBn: 'শিক্ষার্থীর আবেদন', handler: 'student', status: 'submitted' },
  { id: 'department_verification', label: 'Department Verification', labelBn: 'বিভাগীয় যাচাই', handler: 'department', status: 'department_review' },
  { id: 'clearance', label: 'Required Clearance', labelBn: 'প্রয়োজনীয় ছাড়পত্র', handler: 'office', status: 'office_review' },
  { id: 'office_processing', label: 'Relevant Office Processing', labelBn: 'সংশ্লিষ্ট অফিসের প্রক্রিয়াকরণ', handler: 'office', status: 'office_review' },
  { id: 'final_approval', label: 'Final Approval', labelBn: 'চূড়ান্ত অনুমোদন', handler: 'authority', status: 'final_approval' },
  { id: 'document_preparation', label: 'Document Preparation', labelBn: 'ডকুমেন্ট প্রস্তুতি', handler: 'office', status: 'approved' },
  { id: 'collection', label: 'Collection', labelBn: 'সংগ্রহ', handler: 'office', status: 'ready_for_collection' },
]
export const STAGE_STATUS = Object.fromEntries(STAGE_CATALOG.map((s) => [s.id, s.status]))
export const stageMeta = (id) => STAGE_CATALOG.find((s) => s.id === id)

const st = (id, officeId = null) => ({ id, officeId })
/** DEMO default workflows by service category — configurable by the Super Admin. */
export const defaultWorkflowFor = (category) => ({
  academic: [st('submission'), st('department_verification'), st('clearance', 'office-accounts'), st('office_processing'), st('final_approval'), st('document_preparation'), st('collection')],
  student: [st('submission'), st('department_verification'), st('office_processing'), st('document_preparation'), st('collection')],
  special: [st('submission'), st('department_verification'), st('office_processing'), st('final_approval'), st('document_preparation'), st('collection')],
  management: [st('submission'), st('clearance', 'office-accounts'), st('office_processing'), st('final_approval'), st('collection')],
}[category] ?? [st('submission'), st('department_verification'), st('office_processing'), st('collection')])
