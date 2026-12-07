import { beginRenderTracking, hasPendingStoreFetch } from '../api/store'
import { useLiveData } from './useLiveData'
import { useSimulatedLoad } from './useSimulatedLoad'

const noop = () => {}

export function useLiveQuery(selector, key = 'init') {
  const simulated = useSimulatedLoad(key)
  let data = null
  let error = null
  let pending = false
  try {
    beginRenderTracking()
    data = useLiveData(selector)
    pending = hasPendingStoreFetch()
  } catch (e) {
    error = e
  }
  if (error) return { status: 'error', data: null, error, refetch: noop }
  return { status: (simulated || pending) ? 'loading' : 'success', data, error: null, refetch: noop }
}
