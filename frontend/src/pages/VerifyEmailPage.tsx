import { useEffect, useRef, useState } from 'react'
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom'
import { CheckCircle2, LoaderCircle, Mail, RotateCw } from 'lucide-react'

import AuthPageShell from '~/features/auth/AuthPageShell'
import { useAuth } from '~/features/auth/AuthContext'
import {
  authenticateFromLink,
  getApiErrorMessage,
  requestAuthLink,
  type AccountType,
} from '~/eden/authService'

type VerifyLocationState = {
  email?: string
  accountType?: AccountType
  returnTo?: string
}

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { establishSession } = useAuth()
  const processed = useRef(false)
  const [loading, setLoading] = useState(Boolean(searchParams.get('token')))
  const [resending, setResending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resent, setResent] = useState(false)
  const state = (location.state as VerifyLocationState | null) ?? null
  const token = searchParams.get('token')
  const email = state?.email

  useEffect(() => {
    if (!token || processed.current) return
    processed.current = true

    authenticateFromLink(token)
      .then(({ user, sessionToken, isNewUser }) => {
        establishSession(sessionToken, user)
        const destination = isNewUser ? '/profile' : (state?.returnTo ?? '/')
        navigate(destination, { replace: true })
      })
      .catch((cause: unknown) => {
        setError(
          getApiErrorMessage(
            cause,
            'This sign-in link is invalid or expired. Request a new one to continue.'
          )
        )
      })
      .finally(() => {
        setLoading(false)
      })
  }, [token, establishSession, navigate, state?.returnTo])

  async function resendLink() {
    if (!email) return
    setError(null)
    setResent(false)
    setResending(true)
    try {
      await requestAuthLink(email, state?.accountType)
      setResent(true)
    } catch (cause) {
      setError(
        getApiErrorMessage(
          cause,
          'We could not resend your sign-in link. Please try again.'
        )
      )
    } finally {
      setResending(false)
    }
  }

  if (loading) {
    return (
      <AuthPageShell
        eyebrow="Secure sign in"
        title="Verifying your link"
        description="We’re confirming your one-time link and setting up your session."
      >
        <div
          className="flex items-center gap-3 rounded-2xl bg-orange-50 p-4 text-dark-blue"
          role="status"
        >
          <LoaderCircle
            aria-hidden="true"
            className="size-6 animate-spin text-orange-strong"
          />
          <span>One moment, please…</span>
        </div>
      </AuthPageShell>
    )
  }

  if (token) {
    return (
      <AuthPageShell
        eyebrow="Secure sign in"
        title="Link could not be verified"
        description="Sign-in links can only be used once and expire after 15 minutes."
      >
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error ?? 'This link is invalid or has expired.'}
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          {email ? (
            <button
              type="button"
              onClick={resendLink}
              disabled={resending}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-orange-strong px-5 py-3 font-semibold text-white transition hover:bg-orange-700 disabled:opacity-70"
            >
              {resending ? (
                <LoaderCircle className="size-5 animate-spin" />
              ) : (
                <RotateCw className="size-5" />
              )}
              Resend sign-in link
            </button>
          ) : (
            <Link
              to="/login"
              className="inline-flex flex-1 items-center justify-center rounded-xl bg-orange-strong px-5 py-3 font-semibold text-white transition hover:bg-orange-700"
            >
              Request a new link
            </Link>
          )}
        </div>
        {resent && (
          <p role="status" className="mt-4 text-sm text-emerald-700">
            A new link has been sent to your email.
          </p>
        )}
      </AuthPageShell>
    )
  }

  return (
    <AuthPageShell
      eyebrow="Check your inbox"
      title="Your sign-in link is on its way"
      description={
        email
          ? `We sent a secure sign-in link to ${email}. Open it on this device to finish signing in.`
          : 'Open the secure sign-in link from your email to finish signing in.'
      }
    >
      <div className="flex items-center gap-4 rounded-2xl bg-orange-50 p-5">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-white text-orange-strong shadow-sm">
          <Mail aria-hidden="true" className="size-6" />
        </span>
        <div>
          <p className="font-semibold text-dark-blue">
            The link expires in 15 minutes
          </p>
          <p className="mt-1 text-sm leading-5 text-blue-gray">
            Check your spam folder if it doesn’t arrive shortly.
          </p>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}
      {resent && (
        <p
          role="status"
          className="mt-5 flex items-center gap-2 text-sm text-emerald-700"
        >
          <CheckCircle2 aria-hidden="true" className="size-5" />A new link has
          been sent.
        </p>
      )}

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        {email && (
          <button
            type="button"
            onClick={resendLink}
            disabled={resending}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 px-5 py-3 font-semibold text-dark-blue transition hover:border-orange-strong hover:text-orange-strong disabled:opacity-70"
          >
            {resending ? (
              <LoaderCircle
                aria-hidden="true"
                className="size-5 animate-spin"
              />
            ) : (
              <RotateCw aria-hidden="true" className="size-5" />
            )}
            Resend link
          </button>
        )}
        <Link
          to="/login"
          className="inline-flex flex-1 items-center justify-center rounded-xl bg-orange-strong px-5 py-3 font-semibold text-white transition hover:bg-orange-700"
        >
          Back to sign in
        </Link>
      </div>
    </AuthPageShell>
  )
}
