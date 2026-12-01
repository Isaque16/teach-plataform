import { lazy, Suspense } from 'react'
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { Star } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '~/features/auth/AuthContext'
import { getApiErrorMessage } from '~/eden/services/authService.ts'
import { getBookingsPage } from '~/eden/services/bookingService.ts'
import { createReview } from '~/eden/services/reviewService.ts'
import ReviewForm from '~/features/reviews/ReviewForm'
import ReviewsList from '~/features/reviews/ReviewsList'
import {
  getTeacherById,
  getTeacherReviewPage,
} from '~/eden/services/teacherService.ts'

const BookingCalendar = lazy(
  () => import('~/features/bookings/BookingCalendar')
)

export default function TeacherDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { user, isLoading: isAuthLoading } = useAuth()
  const queryClient = useQueryClient()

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
  const bookingsQuery = useInfiniteQuery({
    queryKey: ['bookings', 'student-review-eligibility', user?.id],
    queryFn: ({ pageParam }) => getBookingsPage(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) =>
      lastPage.pagination.hasMore
        ? (lastPage.pagination.nextCursor ?? undefined)
        : undefined,
    enabled: user?.role === 'student' && Boolean(teacher),
  })

  const eligibleBookings =
    bookingsQuery.data?.pages
      .flatMap((page) => page.data)
      .filter(
        (booking) =>
          booking.teacherId === teacher?.userId &&
          booking.bookingStatus === 'completed' &&
          !booking.reviewedByCurrentUser
      ) ?? []

  async function submitReview(input: {
    targetUserId: string
    bookingId: string
    rating: number
    comment?: string
  }) {
    try {
      await createReview(input)
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['teacher-reviews', input.targetUserId],
        }),
        queryClient.invalidateQueries({ queryKey: ['teacher', id] }),
        queryClient.invalidateQueries({ queryKey: ['teachers'] }),
        queryClient.invalidateQueries({ queryKey: ['bookings'] }),
      ])
    } catch (error) {
      throw new Error(
        getApiErrorMessage(
          error,
          'Unable to submit your review. Please try again.'
        )
      )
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

        <section id="reviews" className="mt-8 space-y-6">
          {user?.role === 'student' && (
            <ReviewForm
              bookings={eligibleBookings}
              targetUserId={teacher.userId}
              isLoadingBookings={isAuthLoading || bookingsQuery.isPending}
              hasMoreBookings={Boolean(bookingsQuery.hasNextPage)}
              isLoadingMoreBookings={bookingsQuery.isFetchingNextPage}
              onLoadMoreBookings={() => {
                void bookingsQuery.fetchNextPage()
              }}
              onSubmit={submitReview}
            />
          )}
          {user?.role === 'student' && bookingsQuery.isError && (
            <p role="alert" className="text-sm text-red-700">
              Could not check your completed lessons for review eligibility.
              <button
                type="button"
                onClick={() => void bookingsQuery.refetch()}
                className="ml-2 font-semibold underline"
              >
                Try again
              </button>
            </p>
          )}
          <ReviewsList
            reviews={
              reviewsQuery.data?.pages.flatMap((page) => page.data) ?? []
            }
            reviewCount={teacher.reviewCount}
            rating={teacher.rating === null ? null : Number(teacher.rating)}
            isLoading={reviewsQuery.isPending}
            error={reviewsQuery.isError}
            hasMore={Boolean(reviewsQuery.hasNextPage)}
            isLoadingMore={reviewsQuery.isFetchingNextPage}
            onRetry={() => void reviewsQuery.refetch()}
            onLoadMore={() => {
              void reviewsQuery.fetchNextPage()
            }}
          />
        </section>
      </div>
    </main>
  )
}
