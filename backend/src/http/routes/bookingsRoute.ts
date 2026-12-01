import { Elysia, t } from 'elysia'
import {
  and,
  count,
  eq,
  gte,
  gt,
  inArray,
  lt,
  ne,
  or,
  sql,
} from 'drizzle-orm'

import db from '@/db/connection'
import {
  availabilities,
  bookings,
  plans,
  profiles,
  reviews,
  subjects,
  teacherSubjects,
} from '@/db/schema'
import { auth } from '@/http/auth'
import {
  getSlotDurationMinutes,
  getWeekdayNumber,
  getZonedParts,
  zonedDateTimeToUtc,
} from '@/http/scheduling'

const bookingQueryConfig = {
  columns: {
    id: true,
    studentId: true,
    teacherId: true,
    startAt: true,
    endAt: true,
    status: true,
  },
  with: {
    subject: { columns: { name: true } },
    student: {
      with: {
        profile: {
          columns: { firstName: true, lastName: true, avatarUrl: true },
        },
      },
    },
    teacher: {
      with: {
        profile: {
          columns: { firstName: true, lastName: true, avatarUrl: true },
        },
        teacherProfile: {
          columns: { id: true, isVerified: true, averageRating: true },
        },
      },
    },
  },
} as const

function formatBooking(booking: {
  id: string
  studentId: string
  teacherId: string
  startAt: Date
  endAt: Date
  status: 'pending' | 'confirmed' | 'canceled' | 'completed'
  subject: { name: string } | null
  student: {
    profile: {
      firstName: string
      lastName: string
      avatarUrl: string | null
    } | null
  } | null
  teacher: {
    profile: {
      firstName: string
      lastName: string
      avatarUrl: string | null
    } | null
    teacherProfile: {
      id: string
      isVerified: boolean
      averageRating: string | null
    } | null
  } | null
}) {
  return {
    id: booking.id,
    studentId: booking.studentId,
    teacherId: booking.teacherId,
    startAt: booking.startAt,
    endAt: booking.endAt,
    status:
      booking.status === 'canceled'
        ? 'cancelled'
        : booking.status === 'completed' || booking.endAt <= new Date()
          ? 'completed'
          : 'upcoming',
    bookingStatus: booking.status,
    subject: booking.subject?.name ?? null,
    student: booking.student?.profile
      ? {
          fullName:
            `${booking.student.profile.firstName} ${booking.student.profile.lastName}`.trim(),
          avatarUrl: booking.student.profile.avatarUrl,
        }
      : null,
    teacher: {
      userId: booking.teacherId,
      profileId: booking.teacher?.teacherProfile?.id ?? null,
      fullName: booking.teacher?.profile
        ? `${booking.teacher.profile.firstName} ${booking.teacher.profile.lastName}`.trim()
        : null,
      avatarUrl: booking.teacher?.profile?.avatarUrl ?? null,
      isVerified: booking.teacher?.teacherProfile?.isVerified ?? false,
      averageRating: booking.teacher?.teacherProfile?.averageRating ?? null,
    },
  }
}

const bookingsRoute = new Elysia({ prefix: '/bookings' })
  .use(auth)
  .get(
    '',
    async ({ query, user, status }) => {
      const limit = query.limit === undefined ? 20 : Number(query.limit)
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        return status(400, {
          message: 'limit must be an integer from 1 to 100',
        })
      }

      const cursorId = query.cursor
      const cursorBooking = cursorId
        ? await db.query.bookings.findFirst({
            columns: { id: true, startAt: true },
            where: (booking, { and, eq, or }) =>
              and(
                eq(booking.id, cursorId),
                or(
                  eq(booking.studentId, user.id),
                  eq(booking.teacherId, user.id)
                )
              ),
          })
        : undefined
      if (query.cursor && !cursorBooking) {
        return status(400, { message: 'Invalid booking cursor' })
      }

      const result = await db.query.bookings.findMany({
        ...bookingQueryConfig,
        where: (booking, { and, or, eq, gt }) =>
          and(
            or(eq(booking.studentId, user.id), eq(booking.teacherId, user.id)),
            cursorBooking
              ? or(
                  gt(booking.startAt, cursorBooking.startAt),
                  and(
                    eq(booking.startAt, cursorBooking.startAt),
                    gt(booking.id, cursorBooking.id)
                  )
                )
              : undefined
          ),
        orderBy: (booking, { asc }) => [asc(booking.startAt), asc(booking.id)],
        limit: limit + 1,
      })

      const hasMore = result.length > limit
      const page = hasMore ? result.slice(0, limit) : result
      const bookingIds = page.map((booking) => booking.id)
      const reviewedBookingIds =
        bookingIds.length > 0
          ? await db
              .select({ bookingId: reviews.bookingId })
              .from(reviews)
              .where(
                and(
                  eq(reviews.reviewerId, user.id),
                  inArray(reviews.bookingId, bookingIds)
                )
              )
          : []
      const reviewedIds = new Set(
        reviewedBookingIds.map((review) => review.bookingId)
      )
      return status(200, {
        data: page.map((booking) => ({
          ...formatBooking(booking),
          reviewedByCurrentUser: reviewedIds.has(booking.id),
        })),
        pagination: {
          hasMore,
          nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null,
        },
      })
    },
    {
      query: t.Object({
        limit: t.Optional(t.String()),
        cursor: t.Optional(t.String()),
      }),
      auth: true,
    }
  )
  .get(
    '/:id',
    async ({ params, user, status }) => {
      const booking = await db.query.bookings.findFirst({
        ...bookingQueryConfig,
        where: (fields, { eq, and, or }) =>
          and(
            eq(fields.id, params.id),
            or(eq(fields.studentId, user.id), eq(fields.teacherId, user.id))
          ),
      })
      if (!booking) return status(404, { message: 'Booking not found' })
      return status(200, { data: formatBooking(booking) })
    },
    { params: t.Object({ id: t.String() }), auth: true }
  )
  .post(
    '',
    async ({ body, user, status }) => {
      if (user.role !== 'student') {
        return status(403, { message: 'Only students can create bookings' })
      }

      const startAt = new Date(body.scheduledAt)
      if (!Number.isFinite(startAt.getTime())) {
        return status(400, { message: 'startAt must be a valid ISO datetime' })
      }
      const endAt = new Date(
        startAt.getTime() + getSlotDurationMinutes() * 60_000
      )
      if (startAt.getTime() <= Date.now()) {
        return status(400, {
          message: 'Bookings must be scheduled in the future',
        })
      }

      const availability = await db.query.availabilities.findFirst({
        where: eq(availabilities.id, body.availabilityId),
        with: {
          teacherProfile: { with: { user: { with: { profile: true } } } },
        },
      })
      if (!availability) {
        return status(404, { message: 'Availability not found' })
      }

      const teacherUserId = availability.teacherProfile.userId
      if (availability.teacherProfile.id !== body.teacherId) {
        return status(400, {
          message: 'availabilityId does not belong to teacherId',
        })
      }
      const timeZone =
        availability.teacherProfile.user.profile?.timezone ?? 'UTC'
      const localStart = getZonedParts(startAt, timeZone)
      if (!localStart) {
        return status(400, { message: 'Teacher timezone is invalid' })
      }
      const localDate = `${String(localStart.year).padStart(4, '0')}-${String(localStart.month).padStart(2, '0')}-${String(localStart.day).padStart(2, '0')}`
      const localTime = `${String(localStart.hour).padStart(2, '0')}:${String(localStart.minute).padStart(2, '0')}`
      const localStartAsUtc = zonedDateTimeToUtc(localDate, localTime, timeZone)
      const [windowStartHour, windowStartMinute] = availability.startTime
        .slice(0, 5)
        .split(':')
        .map(Number)
      const [windowEndHour, windowEndMinute] = availability.endTime
        .slice(0, 5)
        .split(':')
        .map(Number)
      const minuteOfDay = localStart.hour * 60 + localStart.minute
      const windowStart = windowStartHour * 60 + windowStartMinute
      const windowEnd = windowEndHour * 60 + windowEndMinute
      const offsetFromWindow = minuteOfDay - windowStart
      if (
        !localStartAsUtc ||
        localStartAsUtc.getTime() !== startAt.getTime() ||
        startAt.getUTCSeconds() !== 0 ||
        startAt.getUTCMilliseconds() !== 0 ||
        getWeekdayNumber(localStart.weekday) !== availability.dayOfWeek ||
        offsetFromWindow < 0 ||
        offsetFromWindow % getSlotDurationMinutes() !== 0 ||
        minuteOfDay + getSlotDurationMinutes() > windowEnd
      ) {
        return status(400, {
          message:
            'startAt must match a 60-minute slot in the selected availability',
        })
      }

      const subjectMatch = await db.query.teacherSubjects.findFirst({
        where: and(
          eq(teacherSubjects.teacherId, teacherUserId),
          eq(teacherSubjects.subjectId, body.subjectId)
        ),
      })
      if (!subjectMatch) {
        return status(400, { message: 'Teacher does not offer this subject' })
      }
      const subject = await db.query.subjects.findFirst({
        where: eq(subjects.id, body.subjectId),
      })
      if (!subject) return status(404, { message: 'Subject not found' })

      const result = await db.transaction(async (tx) => {
        await tx.execute(
          sql`SELECT pg_advisory_xact_lock(hashtextextended(${'student:' + user.id}, 0))`
        )
        await tx.execute(
          sql`SELECT pg_advisory_xact_lock(hashtextextended(${'teacher:' + teacherUserId}, 0))`
        )

        const [studentProfile] = await tx
          .select({ planId: profiles.planId })
          .from(profiles)
          .where(eq(profiles.userId, user.id))
          .limit(1)
        if (!studentProfile?.planId) {
          return { error: 'plan-required' as const }
        }
        const [plan] = await tx
          .select({
            id: plans.id,
            lessonsPerMonth: plans.lessonsPerMonth,
            isActive: plans.isActive,
          })
          .from(plans)
          .where(eq(plans.id, studentProfile.planId))
          .limit(1)
        if (!plan?.isActive) return { error: 'plan-inactive' as const }

        const monthStart = new Date(
          Date.UTC(startAt.getUTCFullYear(), startAt.getUTCMonth(), 1)
        )
        const monthEnd = new Date(
          Date.UTC(startAt.getUTCFullYear(), startAt.getUTCMonth() + 1, 1)
        )
        const [monthlyCount] = await tx
          .select({ value: count() })
          .from(bookings)
          .where(
            and(
              eq(bookings.studentId, user.id),
              ne(bookings.status, 'canceled'),
              gte(bookings.startAt, monthStart),
              lt(bookings.startAt, monthEnd)
            )
          )
        if (monthlyCount.value >= plan.lessonsPerMonth) {
          return { error: 'monthly-limit' as const }
        }

        const [conflict] = await tx
          .select({ id: bookings.id })
          .from(bookings)
          .where(
            and(
              or(
                eq(bookings.teacherId, teacherUserId),
                eq(bookings.studentId, user.id)
              ),
              ne(bookings.status, 'canceled'),
              lt(bookings.startAt, endAt),
              gt(bookings.endAt, startAt)
            )
          )
          .limit(1)
        if (conflict) return { error: 'slot-booked' as const }

        const [createdBooking] = await tx
          .insert(bookings)
          .values({
            studentId: user.id,
            teacherId: teacherUserId,
            subjectId: body.subjectId,
            availabilityId: availability.id,
            startAt,
            endAt,
          })
          .returning()
        if (!createdBooking) return { error: 'booking-create-failed' as const }
        return { booking: createdBooking }
      })

      if ('error' in result && result.error === 'plan-required') {
        return status(403, { message: 'An active lesson plan is required' })
      }
      if ('error' in result && result.error === 'plan-inactive') {
        return status(403, { message: 'The selected lesson plan is inactive' })
      }
      if ('error' in result && result.error === 'monthly-limit') {
        return status(409, { message: 'Monthly lesson limit reached' })
      }
      if ('error' in result && result.error === 'slot-booked') {
        return status(409, { message: 'This time slot is already booked' })
      }
      if ('error' in result && result.error === 'booking-create-failed') {
        return status(500, { message: 'Booking could not be created' })
      }
      const createdBooking = await db.query.bookings.findFirst({
        ...bookingQueryConfig,
        where: eq(bookings.id, result.booking.id),
      })
      if (!createdBooking) {
        return status(500, { message: 'Created booking could not be loaded' })
      }
      return status(201, { data: formatBooking(createdBooking) })
    },
    {
      body: t.Object({
        teacherId: t.String(),
        availabilityId: t.String(),
        subjectId: t.String(),
        scheduledAt: t.String({ format: 'date-time' }),
      }),
      auth: true,
    }
  )
  .patch(
    '/:id/confirm',
    async ({ params, user, status }) => {
      if (user.role !== 'teacher') {
        return status(403, { message: 'Only teachers can confirm bookings' })
      }

      const booking = await db.query.bookings.findFirst({
        where: eq(bookings.id, params.id),
      })
      if (!booking) return status(404, { message: 'Booking not found' })
      if (booking.teacherId !== user.id) {
        return status(403, { message: 'You cannot confirm this booking' })
      }
      if (booking.status !== 'pending' || booking.startAt <= new Date()) {
        return status(409, {
          message: 'Only upcoming pending bookings can be confirmed',
        })
      }

      const [confirmedBooking] = await db
        .update(bookings)
        .set({ status: 'confirmed' })
        .where(
          and(
            eq(bookings.id, params.id),
            eq(bookings.teacherId, user.id),
            eq(bookings.status, 'pending'),
            gt(bookings.startAt, new Date())
          )
        )
        .returning()
      if (!confirmedBooking) {
        return status(409, { message: 'Booking can no longer be confirmed' })
      }

      const bookingDetails = await db.query.bookings.findFirst({
        ...bookingQueryConfig,
        where: eq(bookings.id, confirmedBooking.id),
      })
      if (!bookingDetails) {
        return status(500, { message: 'Confirmed booking could not be loaded' })
      }
      return status(200, { data: formatBooking(bookingDetails) })
    },
    { params: t.Object({ id: t.String() }), auth: true }
  )
  .patch(
    '/:id/cancel',
    async ({ params, user, status }) => {
      const booking = await db.query.bookings.findFirst({
        where: eq(bookings.id, params.id),
      })
      if (!booking) return status(404, { message: 'Booking not found' })
      if (booking.studentId !== user.id && booking.teacherId !== user.id) {
        return status(403, { message: 'You cannot cancel this booking' })
      }
      if (booking.startAt <= new Date()) {
        return status(409, { message: 'A started lesson cannot be canceled' })
      }
      if (booking.status === 'canceled') {
        return status(409, { message: 'Booking is already canceled' })
      }
      if (booking.status === 'completed') {
        return status(409, { message: 'A completed lesson cannot be canceled' })
      }

      const [canceledBooking] = await db
        .update(bookings)
        .set({ status: 'canceled' })
        .where(
          and(
            eq(bookings.id, params.id),
            gt(bookings.startAt, new Date()),
            ne(bookings.status, 'canceled'),
            ne(bookings.status, 'completed')
          )
        )
        .returning()
      if (!canceledBooking) {
        return status(409, { message: 'Booking can no longer be canceled' })
      }
      const canceledBookingDetails = await db.query.bookings.findFirst({
        ...bookingQueryConfig,
        where: eq(bookings.id, canceledBooking.id),
      })
      if (!canceledBookingDetails) {
        return status(500, { message: 'Canceled booking could not be loaded' })
      }
      return status(200, { data: formatBooking(canceledBookingDetails) })
    },
    { params: t.Object({ id: t.String() }), auth: true }
  )

export default bookingsRoute
