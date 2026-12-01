import { useEffect, useState, type FormEvent } from 'react'
import { LoaderCircle, Plus, Save, Trash2 } from 'lucide-react'

import { getApiErrorMessage, type AuthUser } from '~/eden/authService'
import {
  createAvailability,
  createTeacherProfile,
  deleteAvailability,
  getBookings,
  getProfile,
  getReviews,
  getSubjects,
  getTeacherDetails,
  updateAvailability,
  updateTeacherProfile,
  type AvailabilityInput,
} from '~/eden/profileService'

type TeacherPageData = {
  profile: Awaited<ReturnType<typeof getProfile>>
  subjects: Awaited<ReturnType<typeof getSubjects>>
  bookings: Awaited<ReturnType<typeof getBookings>>
  reviews: Awaited<ReturnType<typeof getReviews>>
  details: Awaited<ReturnType<typeof getTeacherDetails>> | null
}
type Availability = NonNullable<
  TeacherPageData['details']
>['availabilities'][number]
type AvailabilityDraft = {
  dayOfWeek: string
  startTime: string
  endTime: string
}

const fieldClass =
  'w-full rounded-xl border border-slate-300 px-4 py-3 text-dark-blue outline-none transition focus:border-orange-strong focus:ring-2 focus:ring-orange-strong/20'
const labelClass = 'mb-2 block text-sm font-semibold text-dark-blue'
const weekdays = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]

async function loadTeacherPageData(userId: string): Promise<TeacherPageData> {
  const [profile, subjects, bookings, reviews] = await Promise.all([
    getProfile(),
    getSubjects(),
    getBookings(),
    getReviews(userId),
  ])
  const details = profile.teacherProfile
    ? await getTeacherDetails(profile.teacherProfile.id)
    : null
  return { profile, subjects, bookings, reviews, details }
}

function toDraft(availability: Availability): AvailabilityDraft {
  return {
    dayOfWeek: String(availability.dayOfWeek),
    startTime: availability.startTime.slice(0, 5),
    endTime: availability.endTime.slice(0, 5),
  }
}

function formatDate(value: string | Date) {
  return new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

export default function TeacherProfilePage({ user }: { user: AuthUser }) {
  const [pageData, setPageData] = useState<TeacherPageData | null>(null)
  const [name, setName] = useState('')
  const [bio, setBio] = useState('')
  const [avatar, setAvatar] = useState('')
  const [country, setCountry] = useState('')
  const [timezone, setTimezone] = useState('UTC')
  const [hourlyRate, setHourlyRate] = useState('')
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([])
  const [newAvailability, setNewAvailability] = useState<AvailabilityDraft>({
    dayOfWeek: '1',
    startTime: '09:00',
    endTime: '10:00',
  })
  const [availabilityDrafts, setAvailabilityDrafts] = useState<
    Record<string, AvailabilityDraft>
  >({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [savingAvailability, setSavingAvailability] = useState<string | null>(
    null
  )
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  function applyPageData(data: TeacherPageData) {
    setPageData(data)
    setName(data.profile.profile?.name ?? '')
    setBio(data.profile.profile?.bio ?? '')
    setAvatar(data.profile.profile?.avatar ?? '')
    setCountry(data.profile.profile?.country ?? '')
    setTimezone(data.profile.profile?.timezone ?? 'UTC')
    setHourlyRate(data.profile.teacherProfile?.hourlyRate ?? '')
    setSelectedSubjects(
      data.profile.teacherProfile?.subjects.map((subject) => subject.slug) ?? []
    )
    setAvailabilityDrafts(
      Object.fromEntries(
        (data.details?.availabilities ?? []).map((availability) => [
          availability.id,
          toDraft(availability),
        ])
      )
    )
  }

  useEffect(() => {
    let active = true
    loadTeacherPageData(user.id)
      .then((data) => {
        if (active) applyPageData(data)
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

  async function refreshPageData() {
    const data = await loadTeacherPageData(user.id)
    applyPageData(data)
  }

  async function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    setSuccess(null)

    try {
      const input = {
        name: name.trim(),
        bio: bio.trim() || null,
        avatar: avatar.trim() || null,
        country: country.trim() || null,
        timezone: timezone.trim(),
        hourlyRate: Number(hourlyRate),
        subjects: selectedSubjects,
      }
      if (pageData?.profile.teacherProfile) {
        await updateTeacherProfile(input)
      } else {
        await createTeacherProfile(input)
      }
      await refreshPageData()
      setSuccess('Your teacher profile has been saved.')
    } catch (cause) {
      setError(
        getApiErrorMessage(cause, 'Unable to save your profile. Please retry.')
      )
    } finally {
      setSaving(false)
    }
  }

  function changeAvailabilityDraft(
    id: string,
    field: keyof AvailabilityDraft,
    value: string
  ) {
    setAvailabilityDrafts((current) => ({
      ...current,
      [id]: { ...current[id], [field]: value },
    }))
  }

  function availabilityInput(
    draft: AvailabilityDraft,
    teacherId: string
  ): AvailabilityInput {
    return {
      teacherId,
      dayOfWeek: Number(draft.dayOfWeek),
      startTime: draft.startTime,
      endTime: draft.endTime,
    }
  }

  async function handleCreateAvailability(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const teacherId = pageData?.profile.teacherProfile?.id
    if (!teacherId) return
    setSavingAvailability('new')
    setError(null)
    setSuccess(null)
    try {
      await createAvailability(availabilityInput(newAvailability, teacherId))
      await refreshPageData()
      setSuccess('Weekly availability added.')
    } catch (cause) {
      setError(
        getApiErrorMessage(
          cause,
          'Unable to add this availability. Please check the time range.'
        )
      )
    } finally {
      setSavingAvailability(null)
    }
  }

  async function handleUpdateAvailability(
    event: FormEvent<HTMLFormElement>,
    availability: Availability
  ) {
    event.preventDefault()
    const teacherId = pageData?.profile.teacherProfile?.id
    const draft = availabilityDrafts[availability.id]
    if (!teacherId || !draft) return
    setSavingAvailability(availability.id)
    setError(null)
    setSuccess(null)
    try {
      await updateAvailability(
        availability.id,
        availabilityInput(draft, teacherId)
      )
      await refreshPageData()
      setSuccess('Weekly availability updated.')
    } catch (cause) {
      setError(
        getApiErrorMessage(
          cause,
          'Unable to update this availability. Please check the time range.'
        )
      )
    } finally {
      setSavingAvailability(null)
    }
  }

  async function handleDeleteAvailability(availabilityId: string) {
    setSavingAvailability(availabilityId)
    setError(null)
    setSuccess(null)
    try {
      await deleteAvailability(availabilityId)
      await refreshPageData()
      setSuccess('Weekly availability removed.')
    } catch (cause) {
      setError(getApiErrorMessage(cause, 'Unable to remove this availability.'))
    } finally {
      setSavingAvailability(null)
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

  const upcomingCount =
    pageData?.bookings.data.filter((booking) => booking.status === 'upcoming')
      .length ?? 0
  const averageRating = pageData?.profile.teacherProfile?.averageRating

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-12 md:px-10">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-orange-strong">
            Teacher account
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

        <section className="mb-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-blue-gray">Hourly rate</p>
            <p className="mt-2 text-2xl font-bold text-dark-blue">
              {pageData?.profile.teacherProfile?.hourlyRate
                ? `$${Number(pageData.profile.teacherProfile.hourlyRate).toFixed(2)}`
                : 'Not set'}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-blue-gray">Average rating</p>
            <p className="mt-2 text-2xl font-bold text-dark-blue">
              {averageRating ? `${Number(averageRating).toFixed(1)} / 5` : '—'}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-blue-gray">Upcoming lessons</p>
            <p className="mt-2 text-2xl font-bold text-dark-blue">
              {upcomingCount}
            </p>
          </div>
        </section>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(300px,0.9fr)]">
          <div className="space-y-8">
            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <h2 className="mb-6 font-title text-2xl text-dark-blue">
                Profile details
              </h2>
              <form className="space-y-5" onSubmit={handleProfileSubmit}>
                <div>
                  <label className={labelClass} htmlFor="teacher-name">
                    Full name
                  </label>
                  <input
                    id="teacher-name"
                    className={fieldClass}
                    autoComplete="name"
                    maxLength={201}
                    required
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor="teacher-bio">
                    Teaching bio
                  </label>
                  <textarea
                    id="teacher-bio"
                    className={fieldClass}
                    rows={4}
                    maxLength={2000}
                    value={bio}
                    onChange={(event) => setBio(event.target.value)}
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor="teacher-avatar">
                    Avatar image URL
                  </label>
                  <input
                    id="teacher-avatar"
                    className={fieldClass}
                    type="url"
                    value={avatar}
                    onChange={(event) => setAvatar(event.target.value)}
                    placeholder="https://example.com/photo.jpg"
                  />
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label className={labelClass} htmlFor="teacher-country">
                      Country
                    </label>
                    <input
                      id="teacher-country"
                      className={fieldClass}
                      maxLength={100}
                      value={country}
                      onChange={(event) => setCountry(event.target.value)}
                    />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="teacher-timezone">
                      Timezone
                    </label>
                    <input
                      id="teacher-timezone"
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
                  <label className={labelClass} htmlFor="teacher-rate">
                    Hourly rate (USD)
                  </label>
                  <input
                    id="teacher-rate"
                    className={fieldClass}
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={hourlyRate}
                    onChange={(event) => setHourlyRate(event.target.value)}
                  />
                </div>
                <fieldset>
                  <legend className={`${labelClass} mb-3`}>Subjects</legend>
                  {pageData?.subjects.length ? (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {pageData.subjects.map((subject) => (
                        <label
                          key={subject.id}
                          className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm text-dark-blue"
                        >
                          <input
                            type="checkbox"
                            className="size-4 accent-orange-600"
                            checked={selectedSubjects.includes(subject.slug)}
                            onChange={(event) =>
                              setSelectedSubjects((current) =>
                                event.target.checked
                                  ? [...current, subject.slug]
                                  : current.filter(
                                      (slug) => slug !== subject.slug
                                    )
                              )
                            }
                          />
                          {subject.name}
                        </label>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-blue-gray">
                      No subjects are available yet.
                    </p>
                  )}
                </fieldset>
                <button
                  type="submit"
                  disabled={saving}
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

            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <h2 className="mb-5 font-title text-2xl text-dark-blue">
                Weekly availability
              </h2>
              {!pageData?.profile.teacherProfile ? (
                <p className="text-sm text-blue-gray">
                  Save your teacher profile before adding available lesson
                  times.
                </p>
              ) : (
                <>
                  <form
                    className="mb-6 grid gap-3 rounded-2xl bg-slate-50 p-4 sm:grid-cols-[1fr_1fr_1fr_auto]"
                    onSubmit={handleCreateAvailability}
                  >
                    <label className="sr-only" htmlFor="new-availability-day">
                      Day of week
                    </label>
                    <select
                      id="new-availability-day"
                      className={fieldClass}
                      value={newAvailability.dayOfWeek}
                      onChange={(event) =>
                        setNewAvailability((draft) => ({
                          ...draft,
                          dayOfWeek: event.target.value,
                        }))
                      }
                    >
                      {weekdays.map((day, index) => (
                        <option key={day} value={index}>
                          {day}
                        </option>
                      ))}
                    </select>
                    <label className="sr-only" htmlFor="new-availability-start">
                      Start time
                    </label>
                    <input
                      id="new-availability-start"
                      className={fieldClass}
                      type="time"
                      required
                      value={newAvailability.startTime}
                      onChange={(event) =>
                        setNewAvailability((draft) => ({
                          ...draft,
                          startTime: event.target.value,
                        }))
                      }
                    />
                    <label className="sr-only" htmlFor="new-availability-end">
                      End time
                    </label>
                    <input
                      id="new-availability-end"
                      className={fieldClass}
                      type="time"
                      required
                      value={newAvailability.endTime}
                      onChange={(event) =>
                        setNewAvailability((draft) => ({
                          ...draft,
                          endTime: event.target.value,
                        }))
                      }
                    />
                    <button
                      type="submit"
                      disabled={savingAvailability !== null}
                      aria-label="Add weekly availability"
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-strong px-4 py-3 font-semibold text-white transition hover:bg-orange-700 disabled:opacity-70"
                    >
                      {savingAvailability === 'new' ? (
                        <LoaderCircle className="size-5 animate-spin" />
                      ) : (
                        <Plus className="size-5" />
                      )}
                      <span className="sm:hidden">Add availability</span>
                    </button>
                  </form>
                  {!pageData.details?.availabilities.length ? (
                    <p className="text-sm text-blue-gray">
                      No weekly availability has been added.
                    </p>
                  ) : (
                    <ul className="space-y-3">
                      {pageData.details.availabilities.map((availability) => {
                        const draft = availabilityDrafts[availability.id]
                        if (!draft) return null
                        return (
                          <li
                            key={availability.id}
                            className="rounded-2xl border border-slate-200 p-4"
                          >
                            <form
                              className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto_auto]"
                              onSubmit={(event) =>
                                handleUpdateAvailability(event, availability)
                              }
                            >
                              <label
                                className="sr-only"
                                htmlFor={`availability-day-${availability.id}`}
                              >
                                Day of week
                              </label>
                              <select
                                id={`availability-day-${availability.id}`}
                                className={fieldClass}
                                value={draft.dayOfWeek}
                                onChange={(event) =>
                                  changeAvailabilityDraft(
                                    availability.id,
                                    'dayOfWeek',
                                    event.target.value
                                  )
                                }
                              >
                                {weekdays.map((day, index) => (
                                  <option key={day} value={index}>
                                    {day}
                                  </option>
                                ))}
                              </select>
                              <label
                                className="sr-only"
                                htmlFor={`availability-start-${availability.id}`}
                              >
                                Start time
                              </label>
                              <input
                                id={`availability-start-${availability.id}`}
                                className={fieldClass}
                                type="time"
                                required
                                value={draft.startTime}
                                onChange={(event) =>
                                  changeAvailabilityDraft(
                                    availability.id,
                                    'startTime',
                                    event.target.value
                                  )
                                }
                              />
                              <label
                                className="sr-only"
                                htmlFor={`availability-end-${availability.id}`}
                              >
                                End time
                              </label>
                              <input
                                id={`availability-end-${availability.id}`}
                                className={fieldClass}
                                type="time"
                                required
                                value={draft.endTime}
                                onChange={(event) =>
                                  changeAvailabilityDraft(
                                    availability.id,
                                    'endTime',
                                    event.target.value
                                  )
                                }
                              />
                              <button
                                type="submit"
                                disabled={savingAvailability !== null}
                                aria-label={`Save ${weekdays[availability.dayOfWeek]} availability`}
                                className="inline-flex items-center justify-center rounded-xl border border-slate-300 px-4 py-3 font-semibold text-dark-blue transition hover:border-orange-strong hover:text-orange-strong disabled:opacity-70"
                              >
                                {savingAvailability === availability.id ? (
                                  <LoaderCircle className="size-5 animate-spin" />
                                ) : (
                                  <Save className="size-5" />
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={savingAvailability !== null}
                                aria-label={`Delete ${weekdays[availability.dayOfWeek]} availability`}
                                onClick={() =>
                                  handleDeleteAvailability(availability.id)
                                }
                                className="inline-flex items-center justify-center rounded-xl border border-red-200 px-4 py-3 text-red-700 transition hover:bg-red-50 disabled:opacity-70"
                              >
                                {savingAvailability === availability.id ? (
                                  <LoaderCircle className="size-5 animate-spin" />
                                ) : (
                                  <Trash2 className="size-5" />
                                )}
                              </button>
                            </form>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </>
              )}
            </section>
          </div>

          <div className="space-y-8">
            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <h2 className="mb-5 font-title text-2xl text-dark-blue">
                Your lessons
              </h2>
              {!pageData?.bookings.data.length ? (
                <p className="text-sm text-blue-gray">
                  Your upcoming lessons will appear here.
                </p>
              ) : (
                <ul className="space-y-3">
                  {pageData.bookings.data.map((booking) => (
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
                        Student: {booking.student?.fullName ?? 'Not provided'}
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
              <div className="mb-5 flex items-center justify-between gap-3">
                <h2 className="font-title text-2xl text-dark-blue">Reviews</h2>
                <span className="text-sm text-blue-gray">
                  {pageData?.details?.reviewCount ?? 0} total
                </span>
              </div>
              {!pageData?.reviews.data.length ? (
                <p className="text-sm text-blue-gray">
                  Reviews from your students will appear here.
                </p>
              ) : (
                <ul className="space-y-4">
                  {pageData.reviews.data.map((review) => (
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
