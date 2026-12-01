import { useEffect, useState, type FormEvent } from 'react'
import { LoaderCircle, Save } from 'lucide-react'

import { getApiErrorMessage, type AuthUser } from '~/eden/authService'
import {
  createStudentProfile,
  getBookings,
  getPlans,
  getProfile,
  getReviews,
  updateStudentPlan,
  updateStudentProfile,
} from '~/eden/profileService'

type ProfileData = Awaited<ReturnType<typeof getProfile>>
type PlansData = Awaited<ReturnType<typeof getPlans>>
type BookingsData = Awaited<ReturnType<typeof getBookings>>
type ReviewsData = Awaited<ReturnType<typeof getReviews>>

const fieldClass =
  'w-full rounded-xl border border-slate-300 px-4 py-3 text-dark-blue outline-none transition focus:border-orange-strong focus:ring-2 focus:ring-orange-strong/20'
const labelClass = 'mb-2 block text-sm font-semibold text-dark-blue'

function formatDate(value: string | Date) {
  return new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

export default function StudentProfilePage({ user }: { user: AuthUser }) {
  const [profile, setProfile] = useState<ProfileData | null>(null)
  const [plans, setPlans] = useState<PlansData>([])
  const [bookings, setBookings] = useState<BookingsData | null>(null)
  const [reviews, setReviews] = useState<ReviewsData | null>(null)
  const [name, setName] = useState('')
  const [bio, setBio] = useState('')
  const [avatar, setAvatar] = useState('')
  const [country, setCountry] = useState('')
  const [timezone, setTimezone] = useState('UTC')
  const [selectedPlanId, setSelectedPlanId] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    Promise.all([getProfile(), getPlans(), getBookings(), getReviews(user.id)])
      .then(([profileData, plansData, bookingsData, reviewsData]) => {
        if (!active) return
        setProfile(profileData)
        setPlans(plansData)
        setBookings(bookingsData)
        setReviews(reviewsData)
        setName(profileData.profile?.name ?? '')
        setBio(profileData.profile?.bio ?? '')
        setAvatar(profileData.profile?.avatar ?? '')
        setCountry(profileData.profile?.country ?? '')
        setTimezone(profileData.profile?.timezone ?? 'UTC')
        setSelectedPlanId(profileData.plan?.id ?? plansData[0]?.id ?? '')
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            getApiErrorMessage(cause, 'Unable to load your profile right now.')
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [user.id])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    setSuccess(null)

    const input = {
      name: name.trim(),
      bio: bio.trim() || null,
      avatar: avatar.trim() || null,
      country: country.trim() || null,
      timezone: timezone.trim(),
    }

    try {
      if (!profile?.profile) {
        await createStudentProfile({ ...input, planId: selectedPlanId })
      } else {
        await updateStudentProfile(input)
        if (selectedPlanId && selectedPlanId !== profile.plan?.id) {
          await updateStudentPlan(user.id, selectedPlanId)
        }
      }

      const updatedProfile = await getProfile()
      setProfile(updatedProfile)
      setSuccess('Your profile has been saved.')
    } catch (cause) {
      setError(
        getApiErrorMessage(cause, 'Unable to save your profile. Please retry.')
      )
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center">
        <p className="flex items-center gap-3 text-dark-blue" role="status">
          <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />
          Loading your profile…
        </p>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-12 md:px-10">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-orange-strong">
            Student account
          </p>
          <h1 className="mt-2 font-title text-3xl text-dark-blue sm:text-4xl">
            Your profile
          </h1>
          <p className="mt-2 text-blue-gray">{user.email}</p>
        </header>

        {error && (
          <p
            role="alert"
            className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}
        {success && (
          <p
            role="status"
            className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            {success}
          </p>
        )}

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(300px,0.9fr)]">
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h2 className="mb-6 font-title text-2xl text-dark-blue">
              Profile details
            </h2>
            <form className="space-y-5" onSubmit={handleSubmit}>
              <div>
                <label className={labelClass} htmlFor="student-name">
                  Full name
                </label>
                <input
                  id="student-name"
                  className={fieldClass}
                  autoComplete="name"
                  maxLength={201}
                  required
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="student-bio">
                  About you
                </label>
                <textarea
                  id="student-bio"
                  className={fieldClass}
                  rows={4}
                  maxLength={2000}
                  value={bio}
                  onChange={(event) => setBio(event.target.value)}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="student-avatar">
                  Avatar image URL
                </label>
                <input
                  id="student-avatar"
                  className={fieldClass}
                  type="url"
                  value={avatar}
                  onChange={(event) => setAvatar(event.target.value)}
                  placeholder="https://example.com/photo.jpg"
                />
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="student-country">
                    Country
                  </label>
                  <input
                    id="student-country"
                    className={fieldClass}
                    maxLength={100}
                    value={country}
                    onChange={(event) => setCountry(event.target.value)}
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor="student-timezone">
                    Timezone
                  </label>
                  <input
                    id="student-timezone"
                    className={fieldClass}
                    required
                    maxLength={100}
                    value={timezone}
                    onChange={(event) => setTimezone(event.target.value)}
                    placeholder="America/New_York"
                  />
                </div>
              </div>
              <div>
                <label className={labelClass} htmlFor="student-plan">
                  Lesson plan
                </label>
                <select
                  id="student-plan"
                  className={fieldClass}
                  required
                  value={selectedPlanId}
                  onChange={(event) => setSelectedPlanId(event.target.value)}
                >
                  {plans.length === 0 && (
                    <option value="">No active plans available</option>
                  )}
                  {plans.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.name} · {plan.lessonsPerMonth} lessons/month ·{' '}
                      {plan.currency} {plan.price.toFixed(2)}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={saving || !selectedPlanId}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-orange-strong px-5 py-3 font-semibold text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto"
              >
                {saving ? (
                  <LoaderCircle
                    aria-hidden="true"
                    className="size-5 animate-spin"
                  />
                ) : (
                  <Save aria-hidden="true" className="size-5" />
                )}
                {saving ? 'Saving…' : 'Save profile'}
              </button>
            </form>
          </section>

          <div className="space-y-8">
            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <h2 className="mb-5 font-title text-2xl text-dark-blue">
                Your lessons
              </h2>
              {!bookings?.data.length ? (
                <p className="text-sm text-blue-gray">
                  Your upcoming lessons will appear here.
                </p>
              ) : (
                <ul className="space-y-3">
                  {bookings.data.map((booking) => (
                    <li
                      key={booking.id}
                      className="rounded-2xl bg-slate-50 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-dark-blue">
                          {booking.subject ?? 'Lesson'}
                        </p>
                        <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold capitalize text-orange-strong">
                          {booking.status}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-blue-gray">
                        Teacher: {booking.teacher.fullName ?? 'Not provided'}
                      </p>
                      <p className="mt-1 text-sm text-blue-gray">
                        {formatDate(booking.startAt)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <h2 className="mb-5 font-title text-2xl text-dark-blue">
                Reviews about you
              </h2>
              {!reviews?.data.length ? (
                <p className="text-sm text-blue-gray">
                  Reviews you receive will appear here.
                </p>
              ) : (
                <ul className="space-y-4">
                  {reviews.data.map((review) => (
                    <li
                      key={review.id}
                      className="border-b border-slate-100 pb-4 last:border-0 last:pb-0"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-semibold text-dark-blue">
                          {review.reviewer.fullName ?? 'Teach member'}
                        </p>
                        <span className="font-semibold text-orange-strong">
                          {review.rating}/5
                        </span>
                      </div>
                      {review.comment && (
                        <p className="mt-2 text-sm leading-6 text-blue-gray">
                          {review.comment}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </div>
    </main>
  )
}
