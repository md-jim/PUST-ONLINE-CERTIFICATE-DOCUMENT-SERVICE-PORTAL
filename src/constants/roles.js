export const ROLES = {
  STUDENT: 'student',
  SUPER_ADMIN: 'super_admin',
  DEPARTMENT_OFFICER: 'department_officer',
  OFFICE_OFFICER: 'office_officer',
}

export const ADMIN_ROLES = [ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_OFFICER, ROLES.OFFICE_OFFICER]

export const ROLE_LABELS = {
  [ROLES.STUDENT]: 'Student',
  [ROLES.SUPER_ADMIN]: 'Super Admin',
  [ROLES.DEPARTMENT_OFFICER]: 'Department Officer',
  [ROLES.OFFICE_OFFICER]: 'Office Officer',
}

export const isAdminRole = (role) => ADMIN_ROLES.includes(role)
