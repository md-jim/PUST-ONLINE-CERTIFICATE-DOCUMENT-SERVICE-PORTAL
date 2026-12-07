// Demo notifications per student (student 2 intentionally has none, to show the empty state).
export const NOTIFICATION_TYPES = ['submitted', 'correction_required', 'approved', 'payment_update', 'ready_for_collection']

export const notifications = [
  { id: 'nt-1', studentId: 'u-student-1', type: 'submitted', title: 'Application submitted', message: 'Your Testimonial application was submitted successfully.', applicationId: 'APP-0003', createdAt: '2026-11-26T09:05:00.000Z', read: false },
  { id: 'nt-2', studentId: 'u-student-1', type: 'correction_required', title: 'Correction required', message: 'The office has asked for a correction on your Character Certificate application.', applicationId: 'APP-0004', createdAt: '2026-11-22T10:00:00.000Z', read: false },
  { id: 'nt-3', studentId: 'u-student-1', type: 'approved', title: 'Application approved', message: 'Your Marksheet application has been approved.', applicationId: 'APP-0005', createdAt: '2026-11-20T11:00:00.000Z', read: true },
  { id: 'nt-4', studentId: 'u-student-1', type: 'payment_update', title: 'Payment update', message: 'The payment status for your Marksheet application was updated. Amount details: [to be confirmed].', applicationId: 'APP-0005', createdAt: '2026-11-13T08:30:00.000Z', read: true },
  { id: 'nt-5', studentId: 'u-student-1', type: 'ready_for_collection', title: 'Document ready for collection', message: 'Your Studentship Certificate is ready. Collection arrangements: [to be confirmed].', applicationId: 'APP-0002', createdAt: '2026-11-05T09:10:00.000Z', read: true },
]
