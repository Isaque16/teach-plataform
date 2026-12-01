import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'

import { useAuth } from '~/features/auth/AuthContext'
import ErrorMessage from '~/shared/components/ErrorMessage'
import LoadingSpinner from '~/shared/components/LoadingSpinner'
import type { AuthUser } from '~/eden/services/authService.ts'

type ProtectedRouteProps = {
  children: ReactNode
  allowedRoles?: readonly AuthUser['role'][]
}

export default function ProtectedRoute({
  children,
  allowedRoles,
}: ProtectedRouteProps) {
  const { user, isLoading, error } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center px-4">
        <LoadingSpinner label="Checking your session…" />
      </main>
    )
  }

  if (!user && error) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col justify-center gap-4 px-4">
        <ErrorMessage message={error} />
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="self-start rounded-xl bg-orange-strong px-5 py-3 font-semibold text-white transition hover:bg-orange-700"
        >
          Retry
        </button>
      </main>
    )
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: `${location.pathname}${location.search}${location.hash}`,
        }}
      />
    )
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />
  }

  return children
}
