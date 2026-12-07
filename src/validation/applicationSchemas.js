import { z } from 'zod'
import { FILE_RULES, MAX_QUANTITY, MAX_SERVICES, quantityAllowed } from '../constants/applicationConfig'
import { getServiceBySlug } from '../services/serviceCatalog'
import { checkFileMeta } from '../utils/fileValidation'

const MOBILE = /^(\+?88)?01[3-9]\d{8}$/
const thisYear = new Date().getFullYear()
const year = z.string().trim()
  .regex(/^\d{4}$/, 'Enter a 4-digit year')
  .refine((y) => Number(y) >= 1990 && Number(y) <= thisYear, `Year must be between 1990 and ${thisYear}`)

export const shapes = {
  personal: z.object({
    fullName: z.string().trim().min(2, 'Full name is required'),
    roll: z.string().trim().min(1, 'Roll number is required'),
    registration: z.string().trim().min(1, 'Registration number is required'),
    fatherName: z.string().trim().min(2, "Father's name is required"),
    motherName: z.string().trim().min(2, "Mother's name is required"),
    mobile: z.string().trim().regex(MOBILE, 'Enter a valid Bangladeshi mobile number, e.g. 01XXXXXXXXX'),
    email: z.string().trim().min(1, 'Email is required').email('Enter a valid email address'),
  }),
  academic: z.object({
    facultyId: z.string().min(1, 'Faculty is required'),
    departmentId: z.string().min(1, 'Department is required'),
    degree: z.string().trim().min(2, 'Degree is required'),
    session: z.string().trim().min(2, 'Session is required'),
    examYear: year,
    passingYear: year,
  }).refine((a) => Number(a.passingYear) >= Number(a.examYear), { path: ['passingYear'], message: 'Passing year cannot be earlier than the examination year' }),
  items: z.array(z.object({ serviceSlug: z.string(), quantity: z.number().int().min(1) }))
    .min(1, 'Select at least one document service')
    .max(MAX_SERVICES, `You can select up to ${MAX_SERVICES} services in one application`)
    .superRefine((items, ctx) => {
      const seen = new Set()
      items.forEach((it, i) => {
        const svc = getServiceBySlug(it.serviceSlug)
        if (!svc || !svc.active) return ctx.addIssue({ code: 'custom', message: svc ? `${svc.en} is no longer available` : 'Unknown service selected', path: [i] })
        if (seen.has(it.serviceSlug)) ctx.addIssue({ code: 'custom', message: `${svc.en} is selected twice`, path: [i] })
        seen.add(it.serviceSlug)
        if (it.quantity > MAX_QUANTITY) ctx.addIssue({ code: 'custom', message: `Quantity for ${svc.en} cannot exceed ${MAX_QUANTITY}`, path: [i] })
        if (!quantityAllowed(svc) && it.quantity !== 1) ctx.addIssue({ code: 'custom', message: `${svc.en} does not allow multiple copies`, path: [i] })
      })
    }),
  files: z.array(z.object({ id: z.string(), name: z.string(), size: z.number(), type: z.string(), kind: z.string().optional() }))
    .min(FILE_RULES.minFiles, `Attach at least ${FILE_RULES.minFiles} supporting document`)
    .max(FILE_RULES.maxFiles, `At most ${FILE_RULES.maxFiles} files are allowed`)
    .superRefine((files, ctx) => files.forEach((f, i) => { const m = checkFileMeta(f); if (m) ctx.addIssue({ code: 'custom', message: m, path: [i] }) })),
  declaration: z.boolean().refine((v) => v === true, 'You must accept the declaration before submitting'),
}

/** One schema per wizard step (indexes 0–4). */
export const STEP_SCHEMAS = [
  z.object({ personal: shapes.personal }),
  z.object({ academic: shapes.academic }),
  z.object({ items: shapes.items }),
  z.object({ files: shapes.files }),
  z.object({ declaration: shapes.declaration }),
]
export const STEP_FIELDS = ['personal', 'academic', 'items', 'files', 'declaration']
export const fullSchema = z.object(shapes)

/** Flatten full-form issues to [{ step, message }] for the review screen. */
export function collectIssues(values) {
  const r = fullSchema.safeParse(values)
  if (r.success) return { data: r.data, issues: [] }
  const seen = new Set()
  const issues = []
  for (const i of r.error.issues) {
    const step = STEP_FIELDS.indexOf(String(i.path[0]))
    const key = `${step}:${i.message}`
    if (step >= 0 && !seen.has(key)) { seen.add(key); issues.push({ step, message: i.message }) }
  }
  return { data: null, issues }
}
