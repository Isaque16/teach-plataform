import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BookOpen, GraduationCap, LoaderCircle, Mail } from 'lucide-react'

import AuthPageShell from '~/features/auth/AuthPageShell'
import {
  getApiErrorMessage,
  requestAuthLink,
  type AccountType,
} from '~/eden/authService'

const accountTypes: {
  value: AccountType
  title: string
  description: string
  Icon: typeof GraduationCap
}[] = [
  {
    value: 'student',
    title: 'Student',
    description: 'Find teachers and book lessons',
    Icon: GraduationCap,
  },
  {
    value: 'teacher',
    title: 'Teacher',
    description: 'Share your knowledge with learners',
    Icon: BookOpen,
  },
]

export default function SignUpPage() {
  const [email, setEmail] = useState('')
  const [accountType, setAccountType] = useState<AccountType>('student')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setLoading(true)

    try {
      await requestAuthLink(email, accountType)
      navigate('/verify-email', {
        state: { email, accountType },
      })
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
      eyebrow="Join the learning community"
      title="Create your account"
      description="Tell us how you’ll use Teach, then we’ll email you a secure sign-in link."
    >
      <form className="space-y-6" onSubmit={handleSubmit}>
        <fieldset>
          <legend className="mb-3 text-sm font-semibold text-dark-blue">
            I want to join as a
          </legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {accountTypes.map(({ value, title, description, Icon }) => (
              <label
                key={value}
                className={`flex cursor-pointer gap-3 rounded-2xl border p-4 transition-colors ${
                  accountType === value
                    ? 'border-orange-strong bg-orange-50 ring-1 ring-orange-strong'
                    : 'border-slate-200 hover:border-orange-light'
                }`}
              >
                <input
                  className="sr-only"
                  type="radio"
                  name="accountType"
                  value={value}
                  checked={accountType === value}
                  onChange={() => setAccountType(value)}
                />
                <Icon
                  aria-hidden="true"
                  className="mt-0.5 size-5 shrink-0 text-orange-strong"
                />
                <span>
                  <span className="block font-semibold text-dark-blue">
                    {title}
                  </span>
                  <span className="mt-1 block text-sm leading-5 text-blue-gray">
                    {description}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label
            htmlFor="signup-email"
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
              id="signup-email"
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
          {loading ? 'Sending your link…' : 'Create account'}
        </button>
      </form>

      <p className="mt-7 text-center text-sm text-blue-gray">
        Already have an account?{' '}
        <Link
          to="/login"
          className="font-semibold text-sky-700 hover:text-sky-800"
        >
          Sign in
        </Link>
      </p>
    </AuthPageShell>
  )
}
