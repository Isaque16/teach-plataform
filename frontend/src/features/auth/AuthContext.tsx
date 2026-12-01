import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import {
  getApiErrorMessage,
  getCurrentUser,
  signOutRequest,
  type AuthUser,
} from '~/eden/services/authService.ts'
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
  const sessionRevision = useRef(0)

  useEffect(() => {
    let active = true
    const requestRevision = sessionRevision.current
    getCurrentUser()
      .then((currentUser) => {
        if (active && requestRevision === sessionRevision.current) {
          setUser(currentUser)
        }
      })
      .catch((cause: unknown) => {
        if (!active || requestRevision !== sessionRevision.current) return
        setError(
          getApiErrorMessage(
            cause,
            'Unable to restore your session. Please refresh to try again.'
          )
        )
      })
      .finally(() => {
        if (active && requestRevision === sessionRevision.current) {
          setIsLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [])

  const establishSession = useCallback(
    (token: string, authenticatedUser: AuthUser) => {
      sessionRevision.current += 1
      setSessionToken(token)
      setUser(authenticatedUser)
      setIsLoading(false)
      setError(null)
    },
    []
  )

  const signOut = useCallback(async () => {
    await signOutRequest()
    sessionRevision.current += 1
    setUser(null)
    setIsLoading(false)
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
