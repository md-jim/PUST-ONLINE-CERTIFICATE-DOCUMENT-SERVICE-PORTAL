import { useContext } from 'react'
import { AuthContext } from '../context/AuthContext'
import { tr } from '../i18n/translate'

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error(tr('useAuth must be used inside <AuthProvider>'))
  return ctx
}
