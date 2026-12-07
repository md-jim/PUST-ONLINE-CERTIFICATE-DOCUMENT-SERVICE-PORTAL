// Service catalogue. All requirement lists are INDICATIVE placeholders; fees,
// processing times and issuing offices are null until verified by the university.

export const SERVICE_CATEGORIES = [
  { id: 'academic', label: 'Academic Documents', labelBn: 'একাডেমিক ডকুমেন্ট' },
  { id: 'student', label: 'Student Certificates', labelBn: 'শিক্ষার্থী সনদ' },
  { id: 'special', label: 'Special Services', labelBn: 'বিশেষ সেবা' },
  { id: 'management', label: 'Document Management', labelBn: 'ডকুমেন্ট ব্যবস্থাপনা' },
]

export const COMMON_REQUIREMENTS = [
  'Registered student account on this portal',
  'Student ID and academic details as recorded by the university',
]

const s = (slug, category, en, bn, description, requiredDocuments = []) => ({
  slug, category, en, bn, description, requiredDocuments,
  fee: null, processingTime: null, deliveryMethod: null, eligibility: null, active: true,
})

export const serviceSeed = [
  // A. Academic Documents
  s('original-certificate', 'academic', 'Original Certificate', 'মূল সনদ', 'Apply for the original certificate awarded by the university on completion of a programme.'),
  s('provisional-certificate', 'academic', 'Provisional Certificate', 'প্রভিশনাল সনদ', 'Request a provisional certificate confirming completion of programme requirements.'),
  s('academic-transcript', 'academic', 'Academic Transcript', 'একাডেমিক ট্রান্সক্রিপ্ট', 'Request an official record of your courses and results.'),
  s('marksheet', 'academic', 'Marksheet', 'নম্বরপত্র', 'Request an official marksheet for a completed examination.'),
  s('duplicate-certificate', 'academic', 'Duplicate Certificate', 'ডুপ্লিকেট সনদ', 'Apply for a duplicate of a certificate that has been lost, damaged or destroyed.', ['A statement explaining the reason for the duplicate request']),
  s('duplicate-marksheet', 'academic', 'Duplicate Marksheet', 'ডুপ্লিকেট নম্বরপত্র', 'Apply for a duplicate of a marksheet that has been lost, damaged or destroyed.', ['A statement explaining the reason for the duplicate request']),

  // B. Student Certificates
  s('testimonial', 'student', 'Testimonial', 'প্রশংসাপত্র', 'Request a testimonial issued by the university for a current or former student.'),
  s('character-certificate', 'student', 'Character Certificate', 'চারিত্রিক সনদ', 'Request a character certificate issued by the university.'),
  s('studentship-certificate', 'student', 'Studentship Certificate', 'শিক্ষার্থী সনদ', 'Request a certificate confirming that you are a student of the university.'),
  s('medium-of-instruction-certificate', 'student', 'Medium of Instruction Certificate', 'শিক্ষার মাধ্যম সনদ', 'Request a certificate stating the medium of instruction of your programme.'),
  s('appeared-certificate', 'student', 'Appeared Certificate', 'পরীক্ষায় অংশগ্রহণের সনদ', 'Request a certificate confirming that you appeared in an examination.'),
  s('enrollment-certificate', 'student', 'Enrollment Certificate', 'নথিভুক্তি সনদ', 'Request a certificate confirming your enrollment in a programme.'),

  // C. Special Services
  s('migration-certificate', 'special', 'Migration Certificate', 'মাইগ্রেশন সনদ', 'Apply for a migration certificate for transfer to another institution.'),
  s('certificate-verification', 'special', 'Certificate Verification', 'সনদ যাচাইকরণ', 'Request verification of a certificate or document issued by the university.', ['Details of the document to be verified']),
  s('certificate-attestation', 'special', 'Certificate Attestation', 'সনদ সত্যায়ন', 'Request attestation of a university-issued certificate.', ['A copy of the document to be attested']),
  s('document-correction', 'special', 'Document Correction', 'ডকুমেন্ট সংশোধন', 'Request correction of information on a university-issued document.', ['Details of the incorrect information', 'Evidence supporting the correction']),
  s('recommendation-letter', 'special', 'Recommendation Letter', 'সুপারিশপত্র', 'Request a recommendation letter from the university.', ['Purpose and recipient of the letter']),

  // D. Document Management
  s('return-of-original-documents', 'management', 'Return of Deposited Original Documents', 'জমাকৃত মূল কাগজপত্র ফেরত', 'Request the return of original documents deposited with the university.', ['Details of the documents deposited']),
  s('security-deposit-refund', 'management', 'Security Deposit Refund', 'জামানত ফেরত', 'Apply for a refund of a security deposit paid to the university.', ['Details of the deposit paid']),
  s('departmental-clearance', 'management', 'Departmental Clearance', 'বিভাগীয় ক্লিয়ারেন্স', 'Request clearance from your department as part of completing your programme.'),
]

