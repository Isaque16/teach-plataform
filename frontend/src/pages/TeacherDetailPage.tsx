import { lazy, Suspense } from 'react'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { Star } from 'lucide-react'

import {
  getTeacherById,
  getTeacherReviewPage,
} from '~/eden/teacherService'

const BookingCalendar = lazy(
  () => import('~/features/bookings/BookingCalendar')
)

function formatReviewDate(value: string | Date) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
  }).format(new Date(value))
}

export default function TeacherDetailPage() {
  const { id } = useParams<{ id: string }>()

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
        <div
          role="alert"
          className="mx-auto max-w-2xl rounded-2xl bg-red-50 p-8 text-center text-red-800"
        >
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
                <Star
                  size={16}
                  className="fill-amber-400 text-amber-400"
                  aria-hidden="true"
                />
                <span className="font-semibold text-dark-blue">
                  {teacher.rating === null
                    ? 'New teacher'
                    : `${teacher.rating.toFixed(1)} out of 5`}
                </span>
                {teacher.rating !== null && (
                  <span>· {teacher.reviewCount} reviews</span>
                )}
                <span className="hidden sm:inline">·</span>
                <span>
                  ${Number(teacher.hourlyRate).toFixed(2)} per lesson
                </span>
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

        <div className="mt-8">
          <Suspense
            fallback={
              <section className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-blue-gray">
                Loading lesson calendar…
              </section>
            }
          >
            <BookingCalendar
              teacherId={teacher.id}
              hourlyRate={teacher.hourlyRate}
              subjects={teacher.subjects}
              timeZone={teacher.timezone || 'UTC'}
            />
          </Suspense>
        </div>

        <section
          id="reviews"
          className="mt-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9"
        >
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
                <Star
                  size={16}
                  className="fill-amber-400 text-amber-400"
                  aria-hidden="true"
                />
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
          {reviewsQuery.data?.pages
            .flatMap((page) => page.data)
            .map((review) => (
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
                        {review.booking?.subject &&
                          ` · ${review.booking.subject}`}
                      </p>
                    </div>
                  </div>
                  <span className="flex items-center gap-1 text-sm font-semibold text-dark-blue">
                    <Star
                      size={14}
                      className="fill-amber-400 text-amber-400"
                      aria-hidden="true"
                    />
                    {review.rating}/5
                  </span>
                </div>
                {review.comment && (
                  <p className="mt-3 leading-6 text-blue-gray">
                    {review.comment}
                  </p>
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
              {reviewsQuery.isFetchingNextPage
                ? 'Loading…'
                : 'Load more reviews'}
            </button>
          )}
        </section>
      </div>
    </main>
  )
}
