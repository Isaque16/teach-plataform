import { Elysia, t } from 'elysia'
import { and, eq, sql } from 'drizzle-orm'

import db from '@/db/connection'
import { bookings, reviews, teacherProfiles, users } from '@/db/schema'
import { auth } from '@/http/auth'

const reviewQueryConfig = {
  columns: {
    id: true,
    rating: true,
    comment: true,
    createdAt: true,
    reviewerId: true,
  },
  with: {
    reviewerProfile: {
      columns: { firstName: true, lastName: true, avatarUrl: true },
    },
    booking: {
      columns: { id: true, startAt: true, endAt: true },
      with: { subject: { columns: { name: true } } },
    },
  },
} as const

const reviewRoute = new Elysia({ prefix: '/reviews' })
  .use(auth)
  .get(
    '',
    async ({ query, status }) => {
      const { targetUserId, cursor } = query
      const limit = query.limit === undefined ? 20 : Number(query.limit)
      if (!targetUserId) {
        return status(400, { message: 'targetUserId is required' })
      }
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        return status(400, {
          message: 'limit must be an integer from 1 to 100',
        })
      }

      const target = await db.query.users.findFirst({
        columns: { id: true },
        where: eq(users.id, targetUserId),
      })
      if (!target) return status(404, { message: 'Review target not found' })

      const cursorReview = cursor
        ? await db.query.reviews.findFirst({
            columns: { id: true, createdAt: true },
            where: and(
              eq(reviews.id, cursor),
              eq(reviews.targetUserId, targetUserId)
            ),
          })
        : undefined
      if (cursor && !cursorReview) {
        return status(400, { message: 'Invalid review cursor' })
      }

      const result = await db.query.reviews.findMany({
        ...reviewQueryConfig,
        where: (review, { and, eq, or, lt }) =>
          and(
            eq(review.targetUserId, targetUserId),
            cursorReview
              ? or(
                  lt(review.createdAt, cursorReview.createdAt),
                  and(
                    eq(review.createdAt, cursorReview.createdAt),
                    lt(review.id, cursorReview.id)
                  )
                )
              : undefined
          ),
        orderBy: (review, { desc }) => [
          desc(review.createdAt),
          desc(review.id),
        ],
        limit: limit + 1,
      })

      const hasMore = result.length > limit
      const page = hasMore ? result.slice(0, limit) : result
      return status(200, {
        data: page.map((review) => ({
          id: review.id,
          rating: review.rating,
          comment: review.comment,
          createdAt: review.createdAt,
          reviewer: {
            userId: review.reviewerId,
            fullName: review.reviewerProfile
              ? `${review.reviewerProfile.firstName} ${review.reviewerProfile.lastName}`.trim()
              : null,
            avatarUrl: review.reviewerProfile?.avatarUrl ?? null,
          },
          booking: review.booking
            ? {
                id: review.booking.id,
                startAt: review.booking.startAt,
                endAt: review.booking.endAt,
                subject: review.booking.subject?.name ?? null,
              }
            : null,
        })),
        pagination: {
          hasMore,
          nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null,
        },
      })
    },
    {
      query: t.Object({
        targetUserId: t.Optional(t.String()),
        limit: t.Optional(t.String()),
        cursor: t.Optional(t.String()),
      }),
    }
  )
  .post(
    '',
    async ({ body, user, status }) => {
      if (user.role !== 'student' && user.role !== 'teacher') {
        return status(403, { message: 'Only students and teachers can review' })
      }

      const booking = await db.query.bookings.findFirst({
        where: eq(bookings.id, body.bookingId),
      })
      if (!booking) return status(404, { message: 'Booking not found' })
      if (booking.status !== 'completed' || booking.endAt > new Date()) {
        return status(409, {
          message: 'Only completed lessons can be reviewed',
        })
      }

      const targetUserId =
        user.role === 'student' ? booking.teacherId : booking.studentId
      const isParticipant =
        user.role === 'student'
          ? booking.studentId === user.id
          : booking.teacherId === user.id
      if (!isParticipant || targetUserId !== body.targetUserId) {
        return status(403, {
          message: 'You can only review the other participant in your lesson',
        })
      }

      const target = await db.query.users.findFirst({
        columns: { id: true, role: true },
        where: eq(users.id, targetUserId),
      })
      const expectedTargetRole = user.role === 'student' ? 'teacher' : 'student'
      if (!target || target.role !== expectedTargetRole) {
        return status(400, { message: 'Invalid review target' })
      }

      const result = await db.transaction(async (tx) => {
        await tx.execute(
          sql`SELECT pg_advisory_xact_lock(hashtextextended(${'review-target:' + targetUserId}, 0))`
        )
        const [createdReview] = await tx
          .insert(reviews)
          .values({
            bookingId: booking.id,
            studentId: booking.studentId,
            teacherId: booking.teacherId,
            reviewerId: user.id,
            targetUserId,
            rating: body.rating,
            comment: body.comment?.trim() || null,
          })
          .onConflictDoNothing({ target: reviews.bookingId })
          .returning({ id: reviews.id })

        if (!createdReview) return { error: 'duplicate' as const }

        if (target.role === 'teacher') {
          const [rating] = await tx
            .select({
              average: sql<string>`COALESCE(AVG(${reviews.rating})::numeric, 0)`,
            })
            .from(reviews)
            .where(eq(reviews.targetUserId, targetUserId))
          await tx
            .update(teacherProfiles)
            .set({ averageRating: Number(rating.average).toFixed(2) })
            .where(eq(teacherProfiles.userId, targetUserId))
        }

        return { reviewId: createdReview.id }
      })

      if (result.error === 'duplicate') {
        return status(409, { message: 'This lesson has already been reviewed' })
      }

      const createdReview = await db.query.reviews.findFirst({
        ...reviewQueryConfig,
        where: eq(reviews.id, result.reviewId),
      })
      if (!createdReview) {
        return status(500, { message: 'Created review could not be loaded' })
      }
      return status(201, {
        data: {
          id: createdReview.id,
          rating: createdReview.rating,
          comment: createdReview.comment,
          createdAt: createdReview.createdAt,
          reviewer: {
            userId: createdReview.reviewerId,
            fullName: createdReview.reviewerProfile
              ? `${createdReview.reviewerProfile.firstName} ${createdReview.reviewerProfile.lastName}`.trim()
              : null,
            avatarUrl: createdReview.reviewerProfile?.avatarUrl ?? null,
          },
          booking: createdReview.booking
            ? {
                id: createdReview.booking.id,
                startAt: createdReview.booking.startAt,
                endAt: createdReview.booking.endAt,
                subject: createdReview.booking.subject?.name ?? null,
              }
            : null,
        },
      })
    },
    {
      body: t.Object({
        targetUserId: t.String({ minLength: 1 }),
        bookingId: t.String({ minLength: 1 }),
        rating: t.Integer({ minimum: 1, maximum: 5 }),
        comment: t.Optional(t.String({ maxLength: 2000 })),
      }),
      auth: true,
    }
  )

export default reviewRoute
