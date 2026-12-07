import { createContext, useCallback, useEffect, useMemo, useState } from 'react'
import { subscribeSession } from '../api/client'
import { invalidateCache } from '../api/store'
import { authService } from '../services/authService'

export const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => authService.getSession())

  useEffect(() => {
    const unsub = subscribeSession((next) => {
      setUser((prev) => (JSON.stringify(prev) !== JSON.stringify(next) ? next : prev))
    })
    const sync = () => { authService.syncSession() }
    sync()
    const onFocus = () => {
      sync()
      invalidateCache('notifications:', 'apps:', 'app:')
    }
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible' && authService.getSession()) {
        sync()
        invalidateCache('notifications:')
      }
    }, 15000)
    window.addEventListener('focus', onFocus)
    return () => {
      unsub()
      clearInterval(timer)
      window.removeEventListener('focus', onFocus)
    }
  }, [])

  const loginStudent = useCallback(async (credentials) => setUser(await authService.loginStudent(credentials)), [])
  const loginStaff = useCallback(async (credentials) => setUser(await authService.loginStaff(credentials)), [])
  const refreshSession = useCallback(async () => setUser(await authService.refreshSession()), [])
  const logout = useCallback(async () => { await authService.logout(); setUser(null) }, [])

  const value = useMemo(
    () => ({ user, isAuthenticated: !!user, loginStudent, loginStaff, refreshSession, logout }),
    [user, loginStudent, loginStaff, refreshSession, logout],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
