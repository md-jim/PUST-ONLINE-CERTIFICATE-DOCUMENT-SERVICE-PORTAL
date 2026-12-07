// Navigation, workflow/status labels, roles, wizard steps and other constants.
export default {
  // public + portal navigation
  'Home': 'হোম', 'About Portal': 'পোর্টাল সম্পর্কে', 'Services': 'সেবাসমূহ', 'Guidelines': 'নির্দেশিকা', 'Process': 'প্রক্রিয়া',
  'Notices': 'নোটিশ', 'Dashboard': 'ড্যাশবোর্ড', 'Apply for Document': 'ডকুমেন্টের জন্য আবেদন', 'My Applications': 'আমার আবেদনসমূহ',
  'Notifications': 'বিজ্ঞপ্তি', 'My Profile': 'আমার প্রোফাইল', 'Help & Support': 'সহায়তা', 'Logout': 'লগআউট',
  'All Applications': 'সকল আবেদন', 'Department Applications': 'বিভাগীয় আবেদন', 'Office Tasks': 'অফিসের কাজ', 'New Applications': 'নতুন আবেদন',
  'Pending Applications': 'অপেক্ষমাণ আবেদন', 'Document Services': 'ডকুমেন্ট সেবা', 'Student Management': 'শিক্ষার্থী ব্যবস্থাপনা',
  'Department Management': 'বিভাগ ব্যবস্থাপনা', 'Officer Management': 'কর্মকর্তা ব্যবস্থাপনা', 'Workflow Management': 'ওয়ার্কফ্লো ব্যবস্থাপনা',
  'Payment Management': 'পেমেন্ট ব্যবস্থাপনা', 'Notice Management': 'নোটিশ ব্যবস্থাপনা', 'Reports & Analytics': 'রিপোর্ট ও বিশ্লেষণ',
  'Audit Logs': 'অডিট লগ', 'Settings': 'সেটিংস',
  // app identity (official names; contact details stay placeholders until the university provides them)
  'Pabna University of Science and Technology': 'পাবনা বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয়',
  'Online Certificate & Document Service Portal': 'অনলাইন সার্টিফিকেট ও ডকুমেন্ট সার্ভিস পোর্টাল',
  '[Official address — to be provided]': '[অফিসিয়াল ঠিকানা — সরবরাহ করা হবে]',
  '[Official phone — to be provided]': '[অফিসিয়াল ফোন — সরবরাহ করা হবে]',
  '[Official email — to be provided]': '[অফিসিয়াল ইমেইল — সরবরাহ করা হবে]',
  '[Responsible office — to be provided]': '[দায়িত্বপ্রাপ্ত অফিস — সরবরাহ করা হবে]',
  '[Office hours — to be confirmed]': '[অফিস সময় — নিশ্চিত করা হবে]',
  // placeholder routes / guards
  'Verify Document': 'ডকুমেন্ট যাচাই', 'Verify the authenticity of an issued document.': 'ইস্যুকৃত ডকুমেন্টের সত্যতা যাচাই করুন।',
  'Student Registration': 'শিক্ষার্থী নিবন্ধন', 'Create a student portal account.': 'শিক্ষার্থী পোর্টালে একটি অ্যাকাউন্ট তৈরি করুন।',
  'Access restricted': 'প্রবেশাধিকার সীমিত', 'Your role does not have access to this module.': 'আপনার ভূমিকার এই অংশে প্রবেশাধিকার নেই।',
  // roles
  'Student': 'শিক্ষার্থী', 'Super Admin': 'সুপার অ্যাডমিন', 'Department Officer': 'বিভাগীয় কর্মকর্তা', 'Office Officer': 'অফিস কর্মকর্তা',
  // application status
  'Draft': 'খসড়া', 'Submitted': 'জমা দেওয়া হয়েছে', 'Department review': 'বিভাগীয় পর্যালোচনা', 'Office review': 'অফিস পর্যালোচনা',
  'Final approval': 'চূড়ান্ত অনুমোদন', 'Correction requested': 'সংশোধনের অনুরোধ', 'Approved': 'অনুমোদিত', 'Rejected': 'প্রত্যাখ্যাত',
  'Ready for collection': 'সংগ্রহের জন্য প্রস্তুত', 'Completed': 'সম্পন্ন',
  // workflow stages
  'Student Submission': 'শিক্ষার্থীর আবেদন জমা', 'Department Verification': 'বিভাগীয় যাচাই', 'Required Clearance': 'প্রয়োজনীয় ক্লিয়ারেন্স',
  'Relevant Office Processing': 'সংশ্লিষ্ট অফিসের প্রক্রিয়াকরণ', 'Final Approval': 'চূড়ান্ত অনুমোদন', 'Document Preparation': 'ডকুমেন্ট প্রস্তুতকরণ', 'Collection': 'সংগ্রহ',
  // processing + payment
  'Not started': 'শুরু হয়নি', 'In progress': 'চলমান', 'On hold': 'স্থগিত', 'Prepared': 'প্রস্তুত করা হয়েছে', 'Ready for hand-over': 'হস্তান্তরের জন্য প্রস্তুত',
  'Pending': 'অপেক্ষমাণ', 'Paid': 'পরিশোধিত', 'Failed': 'ব্যর্থ', 'Refunded': 'ফেরত দেওয়া হয়েছে', 'BDT': 'টাকা',
  // application wizard steps / file kinds
  'Personal': 'ব্যক্তিগত', 'Personal Information': 'ব্যক্তিগত তথ্য', 'Academic': 'একাডেমিক', 'Academic Information': 'একাডেমিক তথ্য',
  'Document Selection': 'ডকুমেন্ট নির্বাচন', 'Supporting Files': 'সহায়ক ফাইল', 'Supporting Documents': 'সহায়ক ডকুমেন্ট', 'Review': 'পর্যালোচনা',
  'Review & Declaration': 'পর্যালোচনা ও ঘোষণা', 'Submission': 'জমা',
  'Select type (optional)': 'ধরন নির্বাচন করুন (ঐচ্ছিক)', 'Student ID / identity document': 'শিক্ষার্থী আইডি / পরিচয়পত্র',
  'Academic document': 'একাডেমিক ডকুমেন্ট', 'Payment receipt': 'পেমেন্ট রসিদ', 'Other': 'অন্যান্য',
  // permission matrix
  'View applications': 'আবেদন দেখা', 'Own department': 'নিজ বিভাগ', 'Own office': 'নিজ অফিস',
  'Manage students (create / edit / deactivate)': 'শিক্ষার্থী ব্যবস্থাপনা (তৈরি / সম্পাদনা / নিষ্ক্রিয়)', 'View only (own department)': 'শুধু দেখা (নিজ বিভাগ)',
  'Manage departments & offices': 'বিভাগ ও অফিস ব্যবস্থাপনা', 'Manage officers & roles': 'কর্মকর্তা ও ভূমিকা ব্যবস্থাপনা',
  'Manage document services & workflows': 'ডকুমেন্ট সেবা ও ওয়ার্কফ্লো ব্যবস্থাপনা', 'Manage notices': 'নোটিশ ব্যবস্থাপনা',
  'Reports & analytics': 'রিপোর্ট ও বিশ্লেষণ', 'Audit logs & settings': 'অডিট লগ ও সেটিংস', 'Verify academic information': 'একাডেমিক তথ্য যাচাই',
  'Department approval / recommendation': 'বিভাগীয় অনুমোদন / সুপারিশ', 'Request correction': 'সংশোধনের অনুরোধ', 'Post progress update': 'অগ্রগতির হালনাগাদ দেওয়া',
  'Verify clearance & supporting documents': 'ক্লিয়ারেন্স ও সহায়ক ডকুমেন্ট যাচাই', 'Manage payment placeholders': 'পেমেন্ট প্লেসহোল্ডার ব্যবস্থাপনা',
  'Update document processing & collection status': 'ডকুমেন্ট প্রক্রিয়াকরণ ও সংগ্রহের অবস্থা হালনাগাদ',
  'Assign officers & forward to other units': 'কর্মকর্তা নিয়োগ ও অন্য ইউনিটে ফরওয়ার্ড', 'Final approval, rejection & status override': 'চূড়ান্ত অনুমোদন, প্রত্যাখ্যান ও অবস্থা পরিবর্তন',
  // file validation messages (returned as plain text)
  '“{0}” has an unsupported file type. Accepted: {1}.': '“{0}” ফাইলের ধরন সমর্থিত নয়। গ্রহণযোগ্য: {1}।',
  '“{0}” content does not match its extension ({1}).': '“{0}” ফাইলের বিষয়বস্তু এক্সটেনশনের ({1}) সাথে মেলে না।',
  '“{0}” is empty.': '“{0}” ফাইলটি খালি।',
  '“{0}” is {1}; the maximum is {2}.': '“{0}” ফাইলের আকার {1}; সর্বোচ্চ {2}।',
  '“{0}” is already attached.': '“{0}” ইতিমধ্যে সংযুক্ত আছে।',
  '“{0}” was not added: at most {1} files are allowed.': '“{0}” যোগ করা হয়নি: সর্বোচ্চ {1}টি ফাইল অনুমোদিত।',
}
