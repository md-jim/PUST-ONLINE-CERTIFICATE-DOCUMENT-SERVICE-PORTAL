import { PATHS } from '../constants/routes'

export const guidelineSteps = [
  { id: 'login', title: 'Log in', text: 'Sign in to the Student Portal with your registered email and password. If you do not have an account, register first.', action: { label: 'Student sign in', to: PATHS.login } },
  { id: 'select', title: 'Select a document', text: 'Browse the Services page, open the document you need and read its requirements before applying.', action: { label: 'View services', to: PATHS.services } },
  { id: 'complete', title: 'Complete the application', text: 'Fill in the application form step by step. Check that your name, ID and academic details match university records.' },
  { id: 'upload', title: 'Upload supporting documents', text: 'Attach the files listed in the requirements. Accepted file types and size limits are to be confirmed.' },
  { id: 'submit', title: 'Submit the application', text: 'Review your answers and submit. You will receive an Application ID to use for tracking.' },
  { id: 'track', title: 'Track application status', text: 'Follow progress in your dashboard, or use public tracking with your Application ID and Student ID.', action: { label: 'Track application', to: PATHS.track } },
  { id: 'respond', title: 'Respond to office queries', text: 'If an office requests more information, open the application or Messages and reply with the requested details or files.' },
  { id: 'collect', title: 'Collect the completed document', text: 'When the status is ready for collection, follow the collection instructions shown. Collection details are to be confirmed.' },
]

export const beforeYouStart = [
  'A registered student account',
  'Your Student ID and programme details',
  'Digital copies of supporting documents (formats to be confirmed)',
  'Payment details, where a fee applies (fees to be confirmed)',
]
