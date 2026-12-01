import { useEffect, useMemo, useState } from 'react'
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useLocation, useParams } from 'react-router-dom'
import { Star } from 'lucide-react'
import { useAuth } from '~/features/auth/AuthContext'
import { getApiErrorMessage } from '~/eden/authService'
import {
  createLessonBooking,
  getTeacherAvailability,
  getTeacherById,
  getTeacherReviewPage,
} from '~/eden/teacherService'

type AvailabilitySlot = {
  availabilityId: string
  teacherId: string
  startAt: string
  endAt: string
}

function dateKeyInTimezone(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  return `${values.year}-${values.month}-${values.day}`
}

function formatSlotTime(value: string, timeZone: string) {
  return new Intl.DateTimeFormat('en', {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value))
}

function formatReviewDate(value: string | Date) {
  return new Intl.DateTimeFormat('en', {
    dateStyle: 'medium',
  }).format(new Date(value))
}

function getDateRange() {
  const today = new Date()
  const startDate = today.toISOString().slice(0, 10)
  today.setUTCDate(today.getUTCDate() + 29)
  return { startDate, endDate: today.toISOString().slice(0, 10) }
}

export default function TeacherDetailPage() {
  const { id } = useParams<{ id: string }>()
  const location = useLocation()
  const { user, isLoading: isAuthLoading } = useAuth()
  const queryClient = useQueryClient()
  const [selectedDate, setSelectedDate] = useState('')
  const [selectedSlot, setSelectedSlot] = useState<AvailabilitySlot | null>(null)
  const [selectedSubject, setSelectedSubject] = useState('')
  const [bookingError, setBookingError] = useState<string | null>(null)
  const [bookingSuccess, setBookingSuccess] = useState(false)
  const [isBooking, setIsBooking] = useState(false)
  const range = useMemo(getDateRange, [])

  useEffect(() => {
    setSelectedDate('')
    setSelectedSlot(null)
    setSelectedSubject('')
    setBookingError(null)
    setBookingSuccess(false)
  }, [id])

  const teacherQuery = useQuery({
    queryKey: ['teacher', id],
    queryFn: () => getTeacherById(id!),
    enabled: Boolean(id),
  })
  const teacher = teacherQuery.data
  const reviewsQuery = useInfiniteQuery({
    queryKey: ['teacher-reviews', teacher?.userId],
    queryFn: ({ pageParam }) =>
      getTeacherReviewPage(teacher!.userId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) =>
      lastPage.pagination.hasMore
        ? (lastPage.pagination.nextCursor ?? undefined)
        : undefined,
    enabled: Boolean(teacher?.userId),
  })
  const availabilityQuery = useQuery({
    queryKey: ['teacher-availability', id, range.startDate, range.endDate],
    queryFn: () =>
      getTeacherAvailability(id!, range.startDate, range.endDate),
    enabled: Boolean(id && teacher),
  })

  const timeZone = teacher?.timezone || 'UTC'
  const slots = (availabilityQuery.data ?? []) as AvailabilitySlot[]
  const dates = useMemo(() => {
    const groups = new Map<string, AvailabilitySlot[]>()
    for (const slot of slots) {
      const key = dateKeyInTimezone(new Date(slot.startAt), timeZone)
      groups.set(key, [...(groups.get(key) ?? []), slot])
    }
    return [...groups.entries()].sort(([left], [right]) =>
      left.localeCompare(right)
    )
  }, [slots, timeZone])

  async function bookSelectedLesson() {
    if (!teacher || !selectedSlot || !selectedSubject || user?.role !== 'student') {
      return
    }

    setBookingError(null)
    setBookingSuccess(false)
    setIsBooking(true)
    try {
      await createLessonBooking({
        teacherId: teacher.id,
        availabilityId: selectedSlot.availabilityId,
        subjectId: selectedSubject,
        scheduledAt: selectedSlot.startAt,
      })
      setBookingSuccess(true)
      setSelectedSlot(null)
      await queryClient.invalidateQueries({
        queryKey: ['teacher-availability', teacher.id],
      })
    } catch (error) {
      setBookingError(
        getApiErrorMessage(error, 'Could not book this lesson. Please try again.')
      )
    } finally {
      setIsBooking(false)
    }
  }

  if (teacherQuery.isPending) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-16">
        <p className="mx-auto max-w-5xl rounded-2xl bg-white p-8 text-center text-blue-gray">
          Loading teacher profile…
        </p>
      </main>
    )
  }

  if (teacherQuery.isError || !teacher) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-16">
        <div role="alert" className="mx-auto max-w-2xl rounded-2xl bg-red-50 p-8 text-center text-red-800">
          We couldn’t load this teacher profile.
          <Link to="/teachers" className="ml-2 font-semibold underline">
            Back to search
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <Link
          to="/teachers"
          className="mb-6 inline-flex font-semibold text-orange-strong hover:underline"
        >
          ← All teachers
        </Link>

        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
            {teacher.avatarUrl ? (
              <img
                src={teacher.avatarUrl}
                alt=""
                className="size-28 rounded-3xl object-cover"
              />
            ) : (
              <div className="flex size-28 items-center justify-center rounded-3xl bg-orange-light/30 font-title text-4xl text-orange-strong">
                {(teacher.firstName?.[0] ?? teacher.name[0] ?? 'T').toUpperCase()}
              </div>
            )}
            <div className="flex-1">
              <p className="mb-2 text-sm font-bold uppercase tracking-[0.16em] text-orange-strong">
                Teacher profile
              </p>
              <h1 className="font-title text-3xl text-dark-blue sm:text-4xl">
                {teacher.name || 'Teacher'}
              </h1>
              <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-blue-gray">
                <Star size={16} className="fill-amber-400 text-amber-400" aria-hidden="true" />
                <span className="font-semibold text-dark-blue">
                  {teacher.rating === null
                    ? 'New teacher'
                    : `${teacher.rating.toFixed(1)} out of 5`}
                </span>
                {teacher.rating !== null && (
                  <span>· {teacher.reviewCount} reviews</span>
                )}
                <span className="hidden sm:inline">·</span>
                <span>${Number(teacher.hourlyRate).toFixed(2)} per lesson</span>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {teacher.subjects.map((subject) => (
                  <span
                    key={subject.id}
                    className="rounded-full bg-sky-50 px-3 py-1.5 text-sm font-semibold text-dark-blue"
                  >
                    {subject.name}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-8 border-t border-slate-100 pt-6">
            <h2 className="font-title text-xl text-dark-blue">About</h2>
            <p className="mt-3 whitespace-pre-line leading-7 text-blue-gray">
              {teacher.bio || 'This teacher has not added a bio yet.'}
            </p>
            {teacher.bioVideoUrl && (
              <a
                href={teacher.bioVideoUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex font-semibold text-orange-strong hover:underline"
              >
                Watch introduction video
              </a>
            )}
          </div>
        </section>

        <section className="mt-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
          <div className="mb-6">
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-strong">
              Schedule a lesson
            </p>
            <h2 className="mt-2 font-title text-2xl text-dark-blue">
              Choose an available time
            </h2>
            <p className="mt-2 text-sm text-blue-gray">
              Times shown in {timeZone}.
            </p>
          </div>

          {availabilityQuery.isPending && (
            <p className="text-blue-gray">Checking upcoming availability…</p>
          )}
          {availabilityQuery.isError && (
            <div role="alert" className="text-red-700">
              Could not load availability.{' '}
              <button
                type="button"
                onClick={() => void availabilityQuery.refetch()}
                className="font-semibold underline"
              >
                Try again
              </button>
            </div>
          )}
          {!availabilityQuery.isPending && !availabilityQuery.isError && dates.length === 0 && (
            <p className="rounded-2xl bg-slate-50 p-5 text-blue-gray">
              No available lesson times in the next 30 days.
            </p>
          )}

          {dates.length > 0 && (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                {dates.map(([date, daySlots]) => {
                  const dateValue = new Date(`${date}T12:00:00.000Z`)
                  const isSelected = selectedDate === date
                  return (
                    <button
                      type="button"
                      key={date}
                      onClick={() => {
                        setSelectedDate(date)
                        setSelectedSlot(null)
                        setBookingSuccess(false)
                      }}
                      aria-pressed={isSelected}
                      className={`rounded-2xl border p-3 text-left transition-colors ${
                        isSelected
                          ? 'border-orange-strong bg-orange-light/20'
                          : 'border-slate-200 hover:border-orange-strong'
                      }`}
                    >
                      <span className="block text-xs text-blue-gray">
                        {new Intl.DateTimeFormat('en', {
                          timeZone: 'UTC',
                          weekday: 'short',
                        }).format(dateValue)}
                      </span>
                      <span className="mt-1 block font-semibold text-dark-blue">
                        {new Intl.DateTimeFormat('en', {
                          timeZone: 'UTC',
                          month: 'short',
                          day: 'numeric',
                        }).format(dateValue)}
                      </span>
                      <span className="mt-1 block text-xs text-blue-gray">
                        {daySlots.length} {daySlots.length === 1 ? 'time' : 'times'}
                      </span>
                    </button>
                  )
                })}
              </div>

              {selectedDate && (
                <div className="mt-6">
                  <h3 className="mb-3 font-semibold text-dark-blue">
                    Available times
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {(dates.find(([date]) => date === selectedDate)?.[1] ?? []).map(
                      (slot) => {
                        const selected = selectedSlot?.startAt === slot.startAt
                        return (
                          <button
                            type="button"
                            key={slot.startAt}
                            onClick={() => {
                              setSelectedSlot(slot)
                              setBookingSuccess(false)
                              setBookingError(null)
                            }}
                            aria-pressed={selected}
                            className={`rounded-xl border px-4 py-2.5 text-sm font-semibold ${
                              selected
                                ? 'border-orange-strong bg-orange-strong text-white'
                                : 'border-slate-200 text-dark-blue hover:border-orange-strong'
                            }`}
                          >
                            {formatSlotTime(slot.startAt, timeZone)}
                          </button>
                        )
                      }
                    )}
                  </div>
                </div>
              )}

              {selectedSlot && (
                <div className="mt-6 rounded-2xl bg-slate-50 p-5">
                  <label className="flex max-w-md flex-col gap-2 text-sm font-semibold text-dark-blue">
                    Lesson subject
                    <select
                      value={selectedSubject}
                      onChange={(event) => setSelectedSubject(event.target.value)}
                      className="h-11 rounded-xl border border-slate-200 bg-white px-3 font-normal"
                    >
                      <option value="">Choose a subject</option>
                      {teacher.subjects.map((subject) => (
                        <option key={subject.id} value={subject.id}>
                          {subject.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  {bookingError && (
                    <p role="alert" className="mt-4 text-sm text-red-700">
                      {bookingError}
                    </p>
                  )}

                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    {isAuthLoading ? (
                      <p className="text-sm text-blue-gray">Checking your account…</p>
                    ) : user?.role === 'student' ? (
                      <button
                        type="button"
                        disabled={!selectedSubject || isBooking}
                        onClick={() => void bookSelectedLesson()}
                        className="rounded-xl bg-orange-strong px-5 py-3 font-semibold text-white transition-colors hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {isBooking ? 'Booking…' : 'Book lesson'}
                      </button>
                    ) : user ? (
                      <p className="text-sm text-blue-gray">
                        Only student accounts can book lessons.
                      </p>
                    ) : (
                      <Link
                        to="/login"
                        state={{ from: location }}
                        className="rounded-xl bg-orange-strong px-5 py-3 font-semibold text-white transition-colors hover:bg-orange-700"
                      >
                        Sign in to book
                      </Link>
                    )}
                    <span className="text-sm text-blue-gray">
                      ${Number(teacher.hourlyRate).toFixed(2)} per 60-minute lesson
                    </span>
                  </div>
                </div>
              )}
              {bookingSuccess && (
                <p role="status" className="mt-5 font-semibold text-green-700">
                  Lesson booked successfully.
                </p>
              )}
            </>
          )}
        </section>

        <section className="mt-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-strong">
                Student feedback
              </p>
              <h2 className="mt-2 font-title text-2xl text-dark-blue">
                Reviews ({teacher.reviewCount})
              </h2>
            </div>
            {teacher.rating !== null && (
              <p className="flex items-center gap-1.5 font-semibold text-dark-blue">
                <Star size={16} className="fill-amber-400 text-amber-400" aria-hidden="true" />
                {teacher.rating.toFixed(1)}
              </p>
            )}
          </div>

          {reviewsQuery.isPending && (
            <p className="text-blue-gray">Loading reviews…</p>
          )}
          {reviewsQuery.isError && (
            <div role="alert" className="text-red-700">
              Could not load reviews.{' '}
              <button
                type="button"
                onClick={() => void reviewsQuery.refetch()}
                className="font-semibold underline"
              >
                Try again
              </button>
            </div>
          )}
          {reviewsQuery.data?.pages.flatMap((page) => page.data).map((review) => (
            <article
              key={review.id}
              className="border-t border-slate-100 py-5 first:border-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  {review.reviewer.avatarUrl ? (
                    <img
                      src={review.reviewer.avatarUrl}
                      alt=""
                      className="size-10 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex size-10 items-center justify-center rounded-full bg-sky-50 font-semibold text-dark-blue">
                      {(review.reviewer.fullName?.[0] ?? 'S').toUpperCase()}
                    </div>
                  )}
                  <div>
                    <p className="font-semibold text-dark-blue">
                      {review.reviewer.fullName || 'Student'}
                    </p>
                    <p className="text-xs text-blue-gray">
                      {formatReviewDate(review.createdAt)}
                      {review.booking?.subject && ` · ${review.booking.subject}`}
                    </p>
                  </div>
                </div>
                <span className="flex items-center gap-1 text-sm font-semibold text-dark-blue">
                  <Star size={14} className="fill-amber-400 text-amber-400" aria-hidden="true" />
                  {review.rating}/5
                </span>
              </div>
              {review.comment && (
                <p className="mt-3 leading-6 text-blue-gray">{review.comment}</p>
              )}
            </article>
          ))}
          {reviewsQuery.data?.pages[0]?.data.length === 0 && (
            <p className="text-blue-gray">No reviews yet.</p>
          )}
          {reviewsQuery.hasNextPage && (
            <button
              type="button"
              disabled={reviewsQuery.isFetchingNextPage}
              onClick={() => void reviewsQuery.fetchNextPage()}
              className="mt-4 rounded-xl border border-slate-200 px-4 py-2.5 font-semibold text-dark-blue hover:border-orange-strong disabled:opacity-50"
            >
              {reviewsQuery.isFetchingNextPage ? 'Loading…' : 'Load more reviews'}
            </button>
          )}
        </section>
      </div>
    </main>
  )
}
