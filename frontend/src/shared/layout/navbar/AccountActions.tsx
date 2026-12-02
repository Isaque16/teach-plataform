import { Link } from 'react-router-dom'

import type { AuthUser } from '~/eden/services/authService'

interface AccountActionsProps {
  user: AuthUser | null
  isLoading: boolean
  signingOut: boolean
  mobile?: boolean
  onNavigate?: () => void
  onSignOut: () => void
}

export default function AccountActions({
  user,
  isLoading,
  signingOut,
  mobile = false,
  onNavigate,
  onSignOut,
}: Readonly<AccountActionsProps>) {
  const linkClassName = mobile
    ? 'btn btn-ghost font-semibold text-lg'
    : 'btn btn-ghost font-semibold'

  if (!user) {
    return (
      <>
        <Link to="/login" onClick={onNavigate} className={linkClassName}>
          Sign In
        </Link>
        <Link
          to="/signup"
          onClick={onNavigate}
          className={
            mobile
              ? 'btn btn-outline border-2 border-black px-6 py-3 text-lg font-semibold'
              : 'btn btn-outline px-6 py-3 font-semibold'
          }
        >
          Create Account
        </Link>
      </>
    )
  }

  return (
    <>
      <Link to="/profile" onClick={onNavigate} className={linkClassName}>
        My profile
      </Link>
      {user.role === 'student' && (
        <Link
          to="/student/bookings"
          onClick={onNavigate}
          className={linkClassName}
        >
          My lessons
        </Link>
      )}
      {user.role === 'teacher' && (
        <Link
          to="/teacher/bookings"
          onClick={onNavigate}
          className={linkClassName}
        >
          Lessons
        </Link>
      )}
      <span
        className={
          mobile
            ? 'truncate text-center text-sm text-blue-gray'
            : 'max-w-48 truncate text-sm text-blue-gray'
        }
      >
        {user.email}
      </span>
      <button
        type="button"
        onClick={onSignOut}
        disabled={signingOut || isLoading}
        className={linkClassName}
      >
        {signingOut ? 'Signing out…' : 'Sign out'}
      </button>
    </>
  )
}
