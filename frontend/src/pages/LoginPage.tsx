import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { LoaderCircle, Mail } from 'lucide-react'

import AuthPageShell from '~/features/auth/AuthPageShell'
import { getApiErrorMessage, requestAuthLink } from '~/eden/authService'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const location = useLocation()
  const navigate = useNavigate()
  const requestedReturnTo = (location.state as { from?: unknown } | null)?.from
  const returnTo =
    typeof requestedReturnTo === 'string' &&
    requestedReturnTo.startsWith('/') &&
    !requestedReturnTo.startsWith('//')
      ? requestedReturnTo
      : undefined

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setLoading(true)

    try {
      await requestAuthLink(email)
      navigate('/verify-email', { state: { email, returnTo } })
    } catch (cause) {
      setError(
        getApiErrorMessage(
          cause,
          'We could not send your sign-in link. Please try again.'
        )
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthPageShell
      eyebrow="Welcome back"
      title="Sign in to Teach"
      description="Enter your email and we’ll send you a secure, one-time sign-in link."
    >
      <form className="space-y-6" onSubmit={handleSubmit}>
        <div>
          <label
            htmlFor="login-email"
            className="mb-2 block text-sm font-semibold text-dark-blue"
          >
            Email address
          </label>
          <div className="relative">
            <Mail
              aria-hidden="true"
              className="absolute left-4 top-1/2 size-5 -translate-y-1/2 text-blue-gray"
            />
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              maxLength={255}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full rounded-xl border border-slate-300 py-3 pl-12 pr-4 text-dark-blue outline-none transition focus:border-orange-strong focus:ring-2 focus:ring-orange-strong/20"
              placeholder="you@example.com"
            />
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-orange-strong px-5 py-3.5 font-semibold text-white transition hover:bg-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-strong disabled:cursor-not-allowed disabled:opacity-70"
        >
          {loading && (
            <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />
          )}
          {loading ? 'Sending your link…' : 'Email me a sign-in link'}
        </button>
      </form>

      <p className="mt-7 text-center text-sm text-blue-gray">
        New to Teach?{' '}
        <Link
          to="/signup"
          className="font-semibold text-sky-700 hover:text-sky-800"
        >
          Create an account
        </Link>
      </p>
    </AuthPageShell>
  )
}
