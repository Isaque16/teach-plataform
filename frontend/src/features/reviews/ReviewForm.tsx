import { useState, type FormEvent } from 'react'
import { Star } from 'lucide-react'

import type { Booking } from '~/eden/services/bookingService.ts'

const fieldClass =
  'w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-dark-blue outline-none transition focus:border-orange-strong focus:ring-2 focus:ring-orange-strong/20'

type ReviewFormProps = {
  bookings: Booking[]
  targetUserId: string
  isLoadingBookings: boolean
  hasMoreBookings: boolean
  isLoadingMoreBookings: boolean
  onLoadMoreBookings: () => void
  onSubmit: (input: {
    targetUserId: string
    bookingId: string
    rating: number
    comment?: string
  }) => Promise<void>
}

function formatLessonDate(value: string | Date) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

export default function ReviewForm({
  bookings,
  targetUserId,
  isLoadingBookings,
  hasMoreBookings,
  isLoadingMoreBookings,
  onLoadMoreBookings,
  onSubmit,
}: ReviewFormProps) {
  const [bookingId, setBookingId] = useState('')
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!bookingId) {
      setError('Choose a completed lesson to review.')
      return
    }
    if (rating < 1 || rating > 5) {
      setError('Select a rating from 1 to 5 stars.')
      return
    }
    if (comment.trim().length > 2000) {
      setError('Your comment must be 2000 characters or fewer.')
      return
    }

    setError(null)
    setSubmitted(false)
    setIsSubmitting(true)
    try {
      await onSubmit({
        targetUserId,
        bookingId,
        rating,
        ...(comment.trim() ? { comment: comment.trim() } : {}),
      })
      setSubmitted(true)
      setBookingId('')
      setRating(0)
      setComment('')
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Unable to submit your review. Please try again.'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="rounded-2xl bg-slate-50 p-5 sm:p-6">
      <h3 className="font-title text-xl text-dark-blue">Share your experience</h3>
      <p className="mt-1 text-sm text-blue-gray">
        Reviews are available after a completed lesson with this teacher.
      </p>

      {isLoadingBookings ? (
        <p className="mt-4 text-sm text-blue-gray">Checking completed lessons…</p>
      ) : (
        <form className="mt-5 space-y-5" onSubmit={handleSubmit}>
          {submitted && (
            <p role="status" className="rounded-xl bg-green-50 p-4 text-sm text-green-800">
              Thank you. Your review has been submitted.
            </p>
          )}
          {bookings.length > 0 ? (
            <label className="block text-sm font-semibold text-dark-blue">
              Completed lesson
              <select
                required
                value={bookingId}
                onChange={(event) => setBookingId(event.target.value)}
                className={`${fieldClass} mt-2 font-normal`}
              >
                <option value="">Choose a lesson</option>
                {bookings.map((booking) => (
                  <option key={booking.id} value={booking.id}>
                    {booking.subject || 'Lesson'} ·{' '}
                    {formatLessonDate(booking.startAt)}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-blue-gray">
              {hasMoreBookings
                ? 'No eligible lessons on this page. Load more to check your history.'
                : 'No unreviewed completed lessons found for this teacher.'}
            </p>
          )}

          <fieldset>
            <legend className="text-sm font-semibold text-dark-blue">
              Your rating
            </legend>
            <div className="mt-2 flex items-center gap-1">
              {Array.from({ length: 5 }, (_, index) => {
                const value = index + 1
                return (
                  <button
                    type="button"
                    key={value}
                    onClick={() => setRating(value)}
                    aria-label={`${value} ${value === 1 ? 'star' : 'stars'}`}
                    aria-pressed={rating === value}
                    className="rounded-md p-1 focus-visible:outline-2 focus-visible:outline-orange-strong"
                  >
                    <Star
                      aria-hidden="true"
                      size={28}
                      className={
                        value <= rating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-300'
                      }
                    />
                  </button>
                )
              })}
              <span className="ml-2 text-sm text-blue-gray">
                {rating ? `${rating} out of 5` : 'Select a rating'}
              </span>
            </div>
          </fieldset>

          <label className="block text-sm font-semibold text-dark-blue">
            Comment <span className="font-normal text-blue-gray">(optional)</span>
            <textarea
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              maxLength={2000}
              rows={4}
              placeholder="What did you enjoy about the lesson?"
              className={`${fieldClass} mt-2 resize-y font-normal`}
            />
            <span className="mt-1 block text-right text-xs font-normal text-blue-gray">
              {comment.length}/2000
            </span>
          </label>

          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={
                !bookings.length ||
                !bookingId ||
                !rating ||
                isSubmitting
              }
              className="rounded-xl bg-orange-strong px-5 py-3 font-semibold text-white transition-colors hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? 'Submitting…' : 'Submit review'}
            </button>
            {hasMoreBookings && (
              <button
                type="button"
                disabled={isLoadingMoreBookings}
                onClick={onLoadMoreBookings}
                className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-dark-blue hover:border-orange-strong disabled:opacity-50"
              >
                {isLoadingMoreBookings ? 'Loading…' : 'Load more lessons'}
              </button>
            )}
          </div>
        </form>
      )}
    </section>
  )
}
