import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import {
  getApiErrorMessage,
  getCurrentUser,
  signOutRequest,
  type AuthUser,
} from '~/eden/authService'
import { setSessionToken } from '~/eden/client'

type AuthContextValue = {
  user: AuthUser | null
  isLoading: boolean
  error: string | null
  establishSession: (token: string, user: AuthUser) => void
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    getCurrentUser()
      .then((currentUser) => {
        if (active) setUser(currentUser)
      })
      .catch((cause: unknown) => {
        if (!active) return
        setError(
          getApiErrorMessage(
            cause,
            'Unable to restore your session. Please refresh to try again.'
          )
        )
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const establishSession = useCallback(
    (token: string, authenticatedUser: AuthUser) => {
      setSessionToken(token)
      setUser(authenticatedUser)
      setError(null)
    },
    []
  )

  const signOut = useCallback(async () => {
    await signOutRequest()
    setUser(null)
    setError(null)
  }, [])

  const value = useMemo(
    () => ({ user, isLoading, error, establishSession, signOut }),
    [user, isLoading, error, establishSession, signOut]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return value
}
