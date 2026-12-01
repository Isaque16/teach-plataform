import { CalendarClock, Check, Clock3, X } from 'lucide-react'
import { Link } from 'react-router-dom'

import type { Booking } from '~/eden/services/bookingService.ts'

function formatBookingDate(startAt: string | Date, endAt: string | Date) {
  const start = new Date(startAt)
  const end = new Date(endAt)
  return `${new Intl.DateTimeFormat(undefined, {
    dateStyle: 'full',
    timeStyle: 'short',
  }).format(start)} – ${new Intl.DateTimeFormat(undefined, {
    timeStyle: 'short',
  }).format(end)}`
}

type BookingCardProps = {
  booking: Booking
  role: 'student' | 'teacher'
  isWorking: boolean
  onCancel?: (bookingId: string) => void
  onConfirm?: (bookingId: string) => void
}

export default function BookingCard({
  booking,
  role,
  isWorking,
  onCancel,
  onConfirm,
}: BookingCardProps) {
  const counterparty =
    role === 'student' ? booking.teacher.fullName : booking.student?.fullName
  const teacherProfileId = booking.teacher.profileId
  const isUpcoming = booking.status === 'upcoming'
  const statusLabel =
    isUpcoming && booking.bookingStatus === 'pending'
      ? 'Awaiting confirmation'
      : booking.bookingStatus === 'confirmed'
        ? 'Confirmed'
        : booking.status
  const statusStyle =
    booking.status === 'cancelled'
      ? 'bg-slate-100 text-slate-600'
      : booking.status === 'completed'
        ? 'bg-green-50 text-green-700'
        : booking.bookingStatus === 'pending'
          ? 'bg-amber-50 text-amber-800'
          : 'bg-orange-50 text-orange-strong'

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-title text-xl text-dark-blue">
            {booking.subject || 'Lesson'}
          </h2>
          <p className="mt-1 text-sm text-blue-gray">
            {role === 'student' ? 'Teacher' : 'Student'}:{' '}
            {counterparty || 'Teach member'}
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusStyle}`}
        >
          {statusLabel}
        </span>
      </div>

      <p className="mt-4 flex items-start gap-2 text-sm text-blue-gray">
        <CalendarClock
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-orange-strong"
        />
        <span>{formatBookingDate(booking.startAt, booking.endAt)}</span>
      </p>

      <div className="mt-5 flex flex-wrap gap-3 border-t border-slate-100 pt-4">
        {role === 'student' && teacherProfileId && (
          <Link
            to={`/teachers/${teacherProfileId}`}
            className="font-semibold text-orange-strong hover:underline"
          >
            View teacher
          </Link>
        )}
        {role === 'student' &&
          booking.status === 'completed' &&
          booking.bookingStatus === 'completed' &&
          teacherProfileId &&
          !booking.reviewedByCurrentUser && (
            <Link
              to={`/teachers/${teacherProfileId}#reviews`}
              className="font-semibold text-orange-strong hover:underline"
            >
              Write a review
            </Link>
          )}
        {role === 'student' &&
          booking.status === 'completed' &&
          booking.bookingStatus === 'completed' &&
          booking.reviewedByCurrentUser && (
            <span className="text-sm text-blue-gray">Review submitted</span>
          )}
        {isUpcoming && booking.bookingStatus === 'pending' && onConfirm && (
          <button
            type="button"
            disabled={isWorking}
            onClick={() => onConfirm(booking.id)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-orange-strong px-3 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
          >
            <Check aria-hidden="true" size={16} />
            {isWorking ? 'Confirming…' : 'Confirm lesson'}
          </button>
        )}
        {isUpcoming && onCancel && (
          <button
            type="button"
            disabled={isWorking}
            onClick={() => onCancel(booking.id)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-dark-blue hover:border-red-300 hover:text-red-700 disabled:opacity-50"
          >
            <X aria-hidden="true" size={16} />
            {isWorking ? 'Cancelling…' : 'Cancel lesson'}
          </button>
        )}
        {isUpcoming && booking.bookingStatus === 'confirmed' && (
          <p className="inline-flex items-center gap-1.5 text-sm text-blue-gray">
            <Clock3 aria-hidden="true" size={16} />
            Lesson confirmed
          </p>
        )}
      </div>
    </article>
  )
}
