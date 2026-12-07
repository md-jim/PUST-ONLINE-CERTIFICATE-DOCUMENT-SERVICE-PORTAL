// SAMPLE notices for demonstration only — not official university announcements.
// Seed for the shared `notices` store, which the Admin Panel manages and the public Notices page reads.
export const NOTICE_CATEGORIES = ['General', 'Service Update', 'Guidelines', 'Maintenance']

export const noticeSeed = [
  { id: 'n-1', title: 'Sample notice: Online document service portal demonstration', date: '2026-11-24', category: 'General', summary: 'Placeholder text. Official announcements will be published here by the university.', attachment: { name: 'sample-notice-1.pdf', size: 'placeholder' }, published: true },
  { id: 'n-2', title: 'Sample notice: New document services added', date: '2026-11-18', category: 'Service Update', summary: 'Placeholder text describing newly available document services.', attachment: null, published: true },
  { id: 'n-3', title: 'Sample notice: How to submit an application online', date: '2026-11-10', category: 'Guidelines', summary: 'Placeholder text pointing students to the Application Guidelines page.', attachment: { name: 'sample-guidelines.pdf', size: 'placeholder' }, published: true },
  { id: 'n-4', title: 'Sample notice: Scheduled portal maintenance', date: '2026-11-03', category: 'Maintenance', summary: 'Placeholder text for a maintenance window. Dates and times to be confirmed.', attachment: null, published: true },
  { id: 'n-5', title: 'Sample notice: Updated list of supporting documents', date: '2026-10-27', category: 'Guidelines', summary: 'Placeholder text for requirement updates. Final lists to be confirmed by issuing offices.', attachment: { name: 'sample-requirements.pdf', size: 'placeholder' }, published: true },
  { id: 'n-6', title: 'Sample notice (draft): Upcoming service changes', date: '2026-12-01', category: 'Service Update', summary: 'Unpublished draft — visible only in the Admin Panel until published.', attachment: null, published: false },
]
