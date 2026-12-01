import { Star } from 'lucide-react'

import type { TeacherReview } from '~/eden/services/teacherService.ts'

type ReviewsListProps = {
  reviews: TeacherReview[]
  reviewCount: number
  rating: number | null
  isLoading: boolean
  error: boolean
  hasMore: boolean
  isLoadingMore: boolean
  onRetry: () => void
  onLoadMore: () => void
}

function formatReviewDate(value: string | Date) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
  }).format(new Date(value))
}

export default function ReviewsList({
  reviews,
  reviewCount,
  rating,
  isLoading,
  error,
  hasMore,
  isLoadingMore,
  onRetry,
  onLoadMore,
}: ReviewsListProps) {
  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-strong">
            Student feedback
          </p>
          <h2 className="mt-2 font-title text-2xl text-dark-blue">
            Reviews ({reviewCount})
          </h2>
        </div>
        {rating !== null && (
          <p className="flex items-center gap-1.5 font-semibold text-dark-blue">
            <Star
              size={16}
              className="fill-amber-400 text-amber-400"
              aria-hidden="true"
            />
            {rating.toFixed(1)}
          </p>
        )}
      </div>

      {isLoading && <p className="text-blue-gray">Loading reviews…</p>}
      {error && (
        <div role="alert" className="text-red-700">
          Could not load reviews.{' '}
          <button
            type="button"
            onClick={onRetry}
            className="font-semibold underline"
          >
            Try again
          </button>
        </div>
      )}
      {!isLoading && !error && reviews.length === 0 && (
        <p className="text-blue-gray">No reviews yet.</p>
      )}

      <div className="divide-y divide-slate-100">
        {reviews.map((review) => (
          <article key={review.id} className="py-5 first:pt-0 last:pb-0">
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
                <Star
                  size={14}
                  className="fill-amber-400 text-amber-400"
                  aria-hidden="true"
                />
                {review.rating}/5
              </span>
            </div>
            {review.comment && (
              <p className="mt-3 leading-6 text-blue-gray">{review.comment}</p>
            )}
          </article>
        ))}
      </div>

      {hasMore && (
        <button
          type="button"
          disabled={isLoadingMore}
          onClick={onLoadMore}
          className="mt-5 rounded-xl border border-slate-200 px-4 py-2.5 font-semibold text-dark-blue hover:border-orange-strong disabled:opacity-50"
        >
          {isLoadingMore ? 'Loading…' : 'Load more reviews'}
        </button>
      )}
      {isLoadingMore && (
        <p className="sr-only" aria-live="polite">
          Loading more reviews
        </p>
      )}
    </section>
  )
}
