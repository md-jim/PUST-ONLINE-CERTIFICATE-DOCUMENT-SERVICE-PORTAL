// SHARED MOCK STUDENT DATA — fictional, for demonstration only.
// Not connected to any real PUST student record or authentication system.
const common = { password: 'demo1234', degree: 'Bachelor programme [placeholder]', session: '[Session placeholder]' }
export const students = [
  { ...common, id: 'u-student-1', name: 'Demo Student One', roll: 'DEMO-0001', registration: 'REG-DEMO-0001', departmentId: 'dept-1', fatherName: 'Demo Father One', motherName: 'Demo Mother One', email: 'student1@demo.test', mobile: '01700000001' },
  { ...common, id: 'u-student-2', name: 'Demo Student Two', roll: 'DEMO-0002', registration: 'REG-DEMO-0002', departmentId: 'dept-2', email: 'student2@demo.test', mobile: '01700000002' },
  { ...common, id: 'u-student-3', name: 'Demo Student Three', roll: 'DEMO-0003', registration: 'REG-DEMO-0003', departmentId: 'dept-2', fatherName: 'Demo Father Three', motherName: 'Demo Mother Three', email: 'student3@demo.test', mobile: '01700000003' },
  { ...common, id: 'u-student-4', name: 'Demo Student Four', roll: 'DEMO-0004', registration: 'REG-DEMO-0004', departmentId: 'dept-3', fatherName: 'Demo Father Four', motherName: 'Demo Mother Four', email: 'student4@demo.test', mobile: '01700000004' },
  { ...common, id: 'u-student-5', name: 'Demo Student Five', roll: 'DEMO-0005', registration: 'REG-DEMO-0005', departmentId: 'dept-1', fatherName: 'Demo Father Five', motherName: 'Demo Mother Five', email: 'student5@demo.test', mobile: '01700000005' },
]
