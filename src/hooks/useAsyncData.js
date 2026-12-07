import { useCallback, useEffect, useState } from 'react'
import { DEMO_LATENCY_MS } from '../utils/delay'

/**
 * Runs a (sync or async) loader with a simulated delay.
 * Returns { status: 'loading' | 'success' | 'error', data, error, refetch }.
 * Pass a stable `deps` array; the loader is re-run when deps change or refetch() is called.
 */
export function useAsyncData(loader, deps = []) {
  const [state, setState] = useState({ status: 'loading', data: null, error: null })
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let active = true
    setState((s) => ({ ...s, status: 'loading', error: null }))
    const timer = setTimeout(async () => {
      try {
        const data = await loader()
        if (active) setState({ status: 'success', data, error: null })
      } catch (error) {
        if (active) setState({ status: 'error', data: null, error })
      }
    }, DEMO_LATENCY_MS)
    return () => { active = false; clearTimeout(timer) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick])

  const refetch = useCallback(() => setTick((t) => t + 1), [])
  return { ...state, refetch }
}
