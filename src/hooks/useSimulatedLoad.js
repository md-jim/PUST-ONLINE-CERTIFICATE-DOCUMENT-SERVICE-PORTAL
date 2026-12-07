import { useEffect, useState } from 'react'
import { DEMO_LATENCY_MS } from '../utils/delay'

/** true for a short moment after mount / key change, so loading states are visible in the demo. */
export function useSimulatedLoad(key = 'init', ms = DEMO_LATENCY_MS) {
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    setLoading(true)
    const t = setTimeout(() => setLoading(false), ms)
    return () => clearTimeout(t)
  }, [key, ms])
  return loading
}
