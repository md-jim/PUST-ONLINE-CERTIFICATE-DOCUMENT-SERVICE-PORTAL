import { ROLES } from '../constants/roles'
import { students } from './students'

// DEMO ONLY — fake accounts and plaintext passwords for frontend demonstration.
const P = 'demo1234'
const staff = [
  { id: 'u-super-1', name: 'Demo Super Admin', email: 'super@demo.test', password: P, role: ROLES.SUPER_ADMIN, active: true },
  { id: 'u-dept-1', name: 'Demo Department Officer (Dept 1)', email: 'dept@demo.test', password: P, role: ROLES.DEPARTMENT_OFFICER, departmentId: 'dept-1', active: true },
  { id: 'u-dept-2', name: 'Demo Department Officer (Dept 2)', email: 'dept2@demo.test', password: P, role: ROLES.DEPARTMENT_OFFICER, departmentId: 'dept-2', active: true },
  { id: 'u-office-1', name: 'Demo Office Officer (Registrar)', email: 'office@demo.test', password: P, role: ROLES.OFFICE_OFFICER, officeId: 'office-registrar', active: true },
  { id: 'u-office-2', name: 'Demo Office Officer (Examinations)', email: 'exam@demo.test', password: P, role: ROLES.OFFICE_OFFICER, officeId: 'office-exam', active: true },
  { id: 'u-office-3', name: 'Demo Office Officer (Accounts)', email: 'accounts@demo.test', password: P, role: ROLES.OFFICE_OFFICER, officeId: 'office-accounts', active: true },
]

export const users = [...students.map((s) => ({ ...s, role: ROLES.STUDENT })), ...staff]
