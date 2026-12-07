import { STATUS_GROUPS } from '../constants/status'

export function summarizeApplications(apps) {
  const count = (group) => apps.filter((a) => STATUS_GROUPS[group].includes(a.status)).length
  return {
    total: apps.length,
    submitted: count('submitted'),
    pending: count('pending'),
    processing: count('processing'),
    completed: count('completed'),
  }
}
