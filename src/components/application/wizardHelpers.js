import { MAX_SERVICES } from '../../constants/applicationConfig'
import { getServiceBySlug } from '../../services/serviceCatalog'

/** Empty/pre-filled form values built from the student's profile. */
export function buildInitialValues(profile, presetSlug = null) {
  return {
    personal: {
      fullName: profile.name ?? '', roll: profile.roll ?? '', registration: profile.registration ?? '',
      fatherName: profile.fatherName ?? '', motherName: profile.motherName ?? '',
      mobile: profile.mobile ?? '', email: profile.email ?? '',
    },
    academic: {
      facultyId: profile.facultyId ?? '', departmentId: profile.departmentId ?? '',
      degree: profile.degree ?? '', session: profile.session ?? '', examYear: '', passingYear: '',
    },
    items: presetSlug && getServiceBySlug(presetSlug) ? [{ serviceSlug: presetSlug, quantity: 1 }] : [],
    files: [],
    declaration: false,
  }
}

/** Profile-provided identity fields are read-only in the wizard. */
export function lockedFlags(profile) {
  return {
    personal: { fullName: !!profile.name, roll: !!profile.roll, registration: !!profile.registration },
    academic: { facultyId: !!profile.facultyId, departmentId: !!profile.departmentId, degree: !!profile.degree, session: !!profile.session },
  }
}

/** Restore a saved draft, but always re-apply locked profile values and an optional preset service. */
export function mergeDraft(fresh, draftValues, locked, presetSlug) {
  const d = draftValues ?? {}
  const pick = (section) => {
    const merged = { ...fresh[section], ...(d[section] ?? {}) }
    for (const [k, isLocked] of Object.entries(locked[section])) if (isLocked) merged[k] = fresh[section][k]
    return merged
  }
  const items = Array.isArray(d.items) ? [...d.items] : []
  if (presetSlug && getServiceBySlug(presetSlug) && !items.some((i) => i.serviceSlug === presetSlug) && items.length < MAX_SERVICES) {
    items.push({ serviceSlug: presetSlug, quantity: 1 })
  }
  return { personal: pick('personal'), academic: pick('academic'), items, files: Array.isArray(d.files) ? d.files : [], declaration: !!d.declaration }
}
