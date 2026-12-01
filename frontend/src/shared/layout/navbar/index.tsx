import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { useAuth } from '~/features/auth/AuthContext'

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
            src="https://via.placeholder.com/24x24"
            alt="Teach logo"
            width="21"
            height="24"
            loading="lazy"
          />
          <Link to="/" className="text-3xl font-title hover:cursor-pointer">
            teach
          </Link>
        </div>

        <ul className="hidden lg:flex menu menu-horizontal px-1 text-lg font-semibold gap-10">
          <li>
            <Link to="/" className="hover-underline">
              Home
            </Link>
          </li>
          <li>
            <Link to="/teachers" className="hover-underline">
              Find Teachers
            </Link>
          </li>
          <li>
            <Link to="/plans" className="hover-underline">
              Plans
            </Link>
          </li>
          <li>
            <Link to="/" className="hover-underline">
              About
            </Link>
          </li>
        </ul>
      </div>

      <div className="navbar-end gap-3 hidden lg:flex">
        {user ? (
          <>
            <Link to="/profile" className="btn btn-ghost font-semibold">
              My profile
            </Link>
            {user.role === 'student' && (
              <Link
                to="/student/bookings"
                className="btn btn-ghost font-semibold"
              >
                My lessons
              </Link>
            )}
            {user.role === 'teacher' && (
              <Link
                to="/teacher/bookings"
                className="btn btn-ghost font-semibold"
              >
                Lessons
              </Link>
            )}
            <span className="max-w-48 truncate text-sm text-blue-gray">
              {user.email}
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut || isLoading}
              className="btn btn-ghost font-semibold"
            >
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </>
        ) : (
          <>
            <Link to="/login" className="btn btn-ghost font-semibold">
              Sign In
            </Link>
            <Link
              to="/signup"
              className="btn btn-outline font-semibold py-3 px-6"
            >
              Create Account
            </Link>
          </>
        )}
      </div>

      <div className="navbar-end lg:hidden">
        <button
          aria-label="Open menu"
          aria-expanded={isOpen}
          aria-controls="mobile-menu"
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="btn btn-square btn-ghost"
        >
          <svg
            width="24"
            height="25"
            viewBox="0 0 24 25"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M3 8C3 7.58579 3.33579 7.25 3.75 7.25H20.25C20.6642 7.25 21 7.58579 21 8C21 8.41421 20.6642 8.75 20.25 8.75H3.75C3.33579 8.75 3 8.41421 3 8Z"
              fill="#0F172A"
            />
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M3 12.5C3 12.0858 3.33579 11.75 3.75 11.75H20.25C20.6642 11.75 21 12.0858 21 12.5C21 12.9142 20.6642 13.25 20.25 13.25H3.75C3.33579 13.25 3 12.9142 3 12.5Z"
              fill="#0F172A"
            />
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M3 17C3 16.5858 3.33579 16.25 3.75 16.25H20.25C20.6642 16.25 21 16.5858 21 17C21 17.4142 20.6642 17.75 20.25 17.75H3.75C3.33579 17.75 3 17.4142 3 17Z"
              fill="#0F172A"
            />
          </svg>
        </button>
      </div>

      {isOpen && (
        <div className="absolute top-20 left-0 right-0 bg-white shadow-md p-5 z-50 lg:hidden">
          <ul className="menu w-full text-lg">
            <li>
              <Link to="/" className="hover-underline">
                Home
              </Link>
            </li>
            <li>
              <Link to="/teachers" className="hover-underline">
                Find Teachers
              </Link>
            </li>
            <li>
              <Link to="/plans" className="hover-underline">
                Plans
              </Link>
            </li>
            <li>
              <Link to="/" className="hover-underline">
                About
              </Link>
            </li>
            <div className="mt-4 flex flex-col gap-3">
              {user ? (
                <>
                  <Link
                    to="/profile"
                    onClick={() => setIsOpen(false)}
                    className="btn btn-ghost font-semibold text-lg"
                  >
                    My profile
                  </Link>
                  {user.role === 'student' && (
                    <Link
                      to="/student/bookings"
                      onClick={() => setIsOpen(false)}
                      className="btn btn-ghost font-semibold text-lg"
                    >
                      My lessons
                    </Link>
                  )}
                  {user.role === 'teacher' && (
                    <Link
                      to="/teacher/bookings"
                      onClick={() => setIsOpen(false)}
                      className="btn btn-ghost font-semibold text-lg"
                    >
                      Lessons
                    </Link>
                  )}
                  <span className="truncate text-center text-sm text-blue-gray">
                    {user.email}
                  </span>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    disabled={signingOut || isLoading}
                    className="btn btn-ghost font-semibold text-lg"
                  >
                    {signingOut ? 'Signing out…' : 'Sign out'}
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setIsOpen(false)}
                    className="btn btn-ghost font-semibold text-lg"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/signup"
                    onClick={() => setIsOpen(false)}
                    className="btn btn-outline py-3 px-6 font-semibold border-2 border-black text-lg"
                  >
                    Create Account
                  </Link>
                </>
              )}
            </div>
          </ul>
        </div>
      )}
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
