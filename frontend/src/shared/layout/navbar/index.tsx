import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { useAuth } from '~/features/auth/AuthContext'

import AccountActions from './AccountActions'
import MobileMenu from './MobileMenu'
import NavigationLinks from './NavigationLinks'

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false)
  const [signOutError, setSignOutError] = useState<string | null>(null)
  const [signingOut, setSigningOut] = useState(false)
  const { user, isLoading, signOut } = useAuth()
  const navigate = useNavigate()

  async function handleSignOut() {
    setSigningOut(true)
    setSignOutError(null)
    try {
      await signOut()
      setIsOpen(false)
      navigate('/')
    } catch {
      setSignOutError('Unable to sign out. Please try again.')
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <nav
      className="navbar relative py-5 px-4 md:px-20"
      aria-label="Main navigation"
    >
      <div className="navbar-start gap-10">
        <div className="flex gap-1">
          <img
            src="/logo.svg"
            alt="Teach logo"
            width="21"
            height="24"
            loading="lazy"
          />
          <Link to="/" className="text-3xl font-title hover:cursor-pointer">
            teach
          </Link>
        </div>

        <NavigationLinks />
      </div>

      <div className="navbar-end hidden gap-3 lg:flex">
        <AccountActions
          user={user}
          isLoading={isLoading}
          signingOut={signingOut}
          onSignOut={handleSignOut}
        />
      </div>

      <MobileMenu
        isOpen={isOpen}
        user={user}
        isLoading={isLoading}
        signingOut={signingOut}
        onToggle={() => setIsOpen(!isOpen)}
        onClose={() => setIsOpen(false)}
        onSignOut={handleSignOut}
      />

      {signOutError && (
        <p
          role="alert"
          className="absolute right-4 top-full z-50 mt-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700 shadow-md md:right-20"
        >
          {signOutError}
        </p>
      )}
    </nav>
  )
}
