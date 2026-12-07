export const APPLICATION_STATUS = {
  DRAFT: 'draft',
  SUBMITTED: 'submitted',
  DEPT_REVIEW: 'department_review',
  OFFICE_REVIEW: 'office_review',
  FINAL_APPROVAL: 'final_approval',
  CORRECTION: 'correction_requested',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  READY: 'ready_for_collection',
  COMPLETED: 'completed',
}

export const STATUS_META = {
  draft: { label: 'Draft', tone: 'neutral' },
  submitted: { label: 'Submitted', tone: 'info' },
  department_review: { label: 'Department review', tone: 'info' },
  office_review: { label: 'Office review', tone: 'info' },
  final_approval: { label: 'Final approval', tone: 'info' },
  correction_requested: { label: 'Correction requested', tone: 'warn' },
  approved: { label: 'Approved', tone: 'ok' },
  rejected: { label: 'Rejected', tone: 'danger' },
  ready_for_collection: { label: 'Ready for collection', tone: 'ok' },
  completed: { label: 'Completed', tone: 'ok' },
}

const S = APPLICATION_STATUS
export const REVIEW_STATUSES = [S.DEPT_REVIEW, S.OFFICE_REVIEW, S.FINAL_APPROVAL]
export const TERMINAL_STATUSES = [S.REJECTED, S.COMPLETED]

// Student dashboard groupings (mutually exclusive). Rejected counts toward Total only.
export const STATUS_GROUPS = {
  submitted: [S.SUBMITTED],
  pending: [S.DRAFT, S.CORRECTION], // waiting on the student
  processing: REVIEW_STATUSES,
  completed: [S.APPROVED, S.READY, S.COMPLETED],
}
