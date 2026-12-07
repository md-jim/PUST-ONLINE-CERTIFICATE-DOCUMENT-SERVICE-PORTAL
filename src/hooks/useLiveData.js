import { useEffect, useReducer } from 'react'

/** Re-runs `selector` whenever ANY shared LocalStorage data changes (this tab or another). */
export function useLiveData(selector) {
  const [, bump] = useReducer((n) => n + 1, 0)
  useEffect(() => {
    window.addEventListener('pust:storage', bump)
    window.addEventListener('storage', bump)
    return () => { window.removeEventListener('pust:storage', bump); window.removeEventListener('storage', bump) }
  }, [])
  return selector()
}
