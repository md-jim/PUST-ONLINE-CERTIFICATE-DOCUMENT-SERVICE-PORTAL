import { STAGE_CATALOG, stageMeta } from '../constants/workflow'

const order = (id) => STAGE_CATALOG.findIndex((s) => s.id === id)

/** Merge several services' stage lists into one ordered list (first list sets the order). */
export function mergeStages(lists) {
  const out = (lists[0] ?? []).map((s) => ({ ...s }))
  for (const list of lists.slice(1)) {
    for (const stage of list) {
      if (out.some((o) => o.id === stage.id)) continue
      const at = out.findIndex((o) => order(o.id) > order(stage.id))
      if (at === -1) out.push({ ...stage }); else out.splice(at, 0, { ...stage })
    }
  }
  return out
}

/** Who handles `stage` for `app`. `orgs` = { departments, offices }. Pure so seeds and services share it. */
export function assignmentFor(stage, app, { departments, offices }) {
  const meta = stageMeta(stage.id)
  if (meta.handler === 'authority') return { type: 'authority', id: 'authority', name: 'Final Authority (Super Admin)' }
  if (meta.handler === 'office') {
    const o = offices.find((x) => x.id === (stage.officeId ?? app.nextOffice?.id))
    if (o) return { type: 'office', id: o.id, name: o.name }
  }
  const d = departments.find((x) => x.id === app.academic.departmentId)
  return { type: 'department', id: d?.id ?? null, name: d?.name ?? '[Department]' }
}
