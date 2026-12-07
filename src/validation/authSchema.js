import { z } from 'zod'

export const loginSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})

export const studentLoginSchema = z.object({
  roll: z.string().trim().min(1, 'Roll number is required').max(30, 'Roll number is too long'),
  registration: z.string().trim().min(1, 'Registration number is required').max(40, 'Registration number is too long'),
  password: z.string().min(1, 'Password is required'),
})

export const forgotPasswordSchema = z.object({
  roll: z.string().trim().min(1, 'Roll number is required').max(30, 'Roll number is too long'),
  registration: z.string().trim().min(1, 'Registration number is required').max(40, 'Registration number is too long'),
})

export const contactUpdateSchema = z.object({
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email address'),
  mobile: z.string().trim().regex(/^(\+?88)?01[3-9]\d{8}$/, 'Enter a valid Bangladeshi mobile number, e.g. 01XXXXXXXXX'),
})

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Full name is required'),
  roll: z.string().trim().min(1, 'Roll number is required').max(30, 'Roll number is too long'),
  registration: z.string().trim().min(1, 'Registration number is required').max(40, 'Registration number is too long'),
  departmentId: z.string().min(1, 'Department is required'),
  degree: z.string().trim().min(1, 'Degree is required'),
  session: z.string().trim().min(1, 'Session is required'),
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email address'),
  mobile: z.string().trim().regex(/^(\+?88)?01[3-9]\d{8}$/, 'Enter a valid Bangladeshi mobile number, e.g. 01XXXXXXXXX'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  confirmPassword: z.string().min(1, 'Confirm your password'),
}).refine((v) => v.password === v.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match' })

export const verifyDocumentSchema = z.object({
  applicationId: z.string().trim().min(1, 'Application ID is required').max(40, 'Application ID is too long'),
})
