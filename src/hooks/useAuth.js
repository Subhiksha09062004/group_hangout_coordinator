import { useEffect } from 'react'
import { useAuthStore } from '@/store/authStore'
import { isJwtExpired } from '@/lib/jwt'

export function useAuth() {
  const user = useAuthStore((s) => s.user)
  const profile = useAuthStore((s) => s.profile)
  const session = useAuthStore((s) => s.session)
  const accessToken = useAuthStore((s) => s.accessToken)
  const loading = useAuthStore((s) => s.loading)
  const initialize = useAuthStore((s) => s.initialize)
  const signOut = useAuthStore((s) => s.signOut)
  const loginWithCredentials = useAuthStore((s) => s.loginWithCredentials)
  const signUpWithCredentials = useAuthStore((s) => s.signUpWithCredentials)

  const isAuthenticated = Boolean(accessToken && !isJwtExpired(accessToken))

  useEffect(() => {
    initialize()
  }, [initialize])

  return {
    user,
    profile,
    session,
    accessToken,
    loading,
    signOut,
    loginWithCredentials,
    signUpWithCredentials,
    isAuthenticated,
  }
}
