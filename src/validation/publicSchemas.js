import { z } from 'zod'

export const trackSchema = z.object({
  applicationId: z.string().trim().min(1, 'Application ID is required').max(30, 'Application ID is too long'),
  studentId: z.string().trim().min(1, 'Student ID is required').max(30, 'Student ID is too long'),
})

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name'),
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email address'),
  subject: z.string().trim().min(3, 'Enter a subject'),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(1000, 'Message is too long'),
})
