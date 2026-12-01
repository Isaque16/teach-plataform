import { useMemo, useState } from 'react'
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'

import BookingCard from '~/features/bookings/BookingCard'
import { getApiErrorMessage } from '~/eden/services/authService.ts'
import {
  cancelBooking,
  confirmBooking,
  getBookingsPage,
} from '~/eden/services/bookingService.ts'

type BookingRole = 'student' | 'teacher'
type BookingStatus = 'upcoming' | 'completed' | 'cancelled'

const statuses: BookingStatus[] = ['upcoming', 'completed', 'cancelled']

export default function BookingsPage({ role }: { role: BookingRole }) {
  const [selectedStatus, setSelectedStatus] =
    useState<BookingStatus>('upcoming')
  const [workingBookingId, setWorkingBookingId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const queryClient = useQueryClient()
  const bookingsQuery = useInfiniteQuery({
    queryKey: ['bookings', role],
    queryFn: ({ pageParam }) => getBookingsPage(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) =>
      lastPage.pagination.hasMore
        ? (lastPage.pagination.nextCursor ?? undefined)
        : undefined,
  })

  const allBookings = useMemo(
    () => bookingsQuery.data?.pages.flatMap((page) => page.data) ?? [],
    [bookingsQuery.data]
  )
  const visibleBookings = allBookings.filter(
    (booking) => booking.status === selectedStatus
  )

  async function handleCancel(bookingId: string) {
    if (!window.confirm('Cancel this lesson? This will release the time slot.')) {
      return
    }

    setWorkingBookingId(bookingId)
    setActionError(null)
    try {
      await cancelBooking(bookingId)
      await queryClient.invalidateQueries({ queryKey: ['bookings'] })
    } catch (error) {
      setActionError(
        getApiErrorMessage(error, 'Could not cancel this lesson. Please try again.')
      )
    } finally {
      setWorkingBookingId(null)
    }
  }

  async function handleConfirm(bookingId: string) {
    setWorkingBookingId(bookingId)
    setActionError(null)
    try {
      await confirmBooking(bookingId)
      await queryClient.invalidateQueries({ queryKey: ['bookings'] })
    } catch (error) {
      setActionError(
        getApiErrorMessage(error, 'Could not confirm this lesson. Please try again.')
      )
    } finally {
      setWorkingBookingId(null)
    }
  }

  const title =
    role === 'student' ? 'Your lessons' : 'Lessons with your students'

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8">
          <Link
            to="/profile"
            className="mb-5 inline-flex font-semibold text-orange-strong hover:underline"
          >
            ← Back to profile
          </Link>
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-orange-strong">
            {role === 'student' ? 'Student account' : 'Teacher account'}
          </p>
          <h1 className="mt-2 font-title text-3xl text-dark-blue sm:text-4xl">
            {title}
          </h1>
          <p className="mt-2 text-blue-gray">
            Review upcoming lessons and your booking history.
          </p>
        </header>

        <div
          className="mb-6 flex flex-wrap gap-2"
          aria-label="Filter bookings by status"
        >
          {statuses.map((status) => (
            <button
              type="button"
              aria-pressed={selectedStatus === status}
              key={status}
              onClick={() => setSelectedStatus(status)}
              className={`rounded-full px-4 py-2 text-sm font-semibold capitalize transition-colors ${
                selectedStatus === status
                  ? 'bg-dark-blue text-white'
                  : 'border border-slate-200 bg-white text-dark-blue hover:border-orange-strong'
              }`}
            >
              {status}
              {allBookings.filter((booking) => booking.status === status).length >
                0 &&
                ` (${
                  allBookings.filter((booking) => booking.status === status).length
                })`}
            </button>
          ))}
        </div>

        {actionError && (
          <p
            role="alert"
            className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {actionError}
          </p>
        )}

        {bookingsQuery.isPending && (
          <p className="rounded-2xl bg-white p-8 text-center text-blue-gray">
            Loading bookings…
          </p>
        )}
        {bookingsQuery.isError && (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-800"
          >
            Could not load your bookings.
            <button
              type="button"
              onClick={() => void bookingsQuery.refetch()}
              className="ml-3 font-semibold underline"
            >
              Try again
            </button>
          </div>
        )}
        {!bookingsQuery.isPending &&
          !bookingsQuery.isError &&
          visibleBookings.length === 0 && (
            <div className="rounded-3xl border border-slate-200 bg-white px-6 py-14 text-center">
              <h2 className="font-title text-2xl text-dark-blue">
                No {selectedStatus} lessons
              </h2>
              <p className="mt-2 text-blue-gray">
                {selectedStatus === 'upcoming'
                  ? role === 'student'
                    ? 'Find a teacher and book your first lesson.'
                    : 'New lesson requests from students will appear here.'
                  : 'Your lesson history will appear here.'}
              </p>
              {role === 'student' && selectedStatus === 'upcoming' && (
                <Link
                  to="/teachers"
                  className="mt-5 inline-flex rounded-xl bg-orange-strong px-5 py-3 font-semibold text-white hover:bg-orange-700"
                >
                  Find a teacher
                </Link>
              )}
            </div>
          )}

        <div className="space-y-4">
          {visibleBookings.map((booking) => (
            <BookingCard
              key={booking.id}
              booking={booking}
              role={role}
              isWorking={workingBookingId === booking.id}
              onCancel={
                selectedStatus === 'upcoming' ? (id) => void handleCancel(id) : undefined
              }
              onConfirm={
                role === 'teacher' && selectedStatus === 'upcoming'
                  ? (id) => void handleConfirm(id)
                  : undefined
              }
            />
          ))}
        </div>

        {bookingsQuery.hasNextPage && (
          <div className="mt-7 text-center">
            <button
              type="button"
              disabled={bookingsQuery.isFetchingNextPage}
              onClick={() => void bookingsQuery.fetchNextPage()}
              className="rounded-xl border border-slate-200 bg-white px-5 py-3 font-semibold text-dark-blue hover:border-orange-strong disabled:opacity-50"
            >
              {bookingsQuery.isFetchingNextPage
                ? 'Loading…'
                : 'Load more lessons'}
            </button>
          </div>
        )}
        {bookingsQuery.isFetchNextPageError && (
          <p role="alert" className="mt-4 text-center text-sm text-red-700">
            Could not load more lessons. Please retry.
          </p>
        )}
      </div>
    </main>
  )
}
