import { Elysia, NotFoundError, t } from 'elysia'
import { auth } from '@/http/auth'
import db from '@/db/connection'
import { bookings } from '@/db/schema'
import { eq } from 'drizzle-orm'

const bookingQueryConfig = {
  columns: {
    id: true,
    startAt: true,
    endAt: true,
    status: true,
  },
  with: {
    subject: {
      columns: {
        name: true,
      },
    },
    teacher: {
      with: {
        profile: {
          columns: {
            firstName: true,
            lastName: true,
            avatarUrl: true,
          },
        },
        teacherProfile: {
          columns: {
            isVerified: true,
            averageRating: true,
          },
        },
      },
    },
  },
} as const

const bookingsRoute = new Elysia({ prefix: '/bookings' })
  .use(auth)

  .get('', async ({ getCurrentUser, status }) => {
    const { userId } = await getCurrentUser()

    const result = await db.query.bookings.findMany({
      ...bookingQueryConfig,
      where: (bookings, { or, eq }) =>
        or(eq(bookings.studentId, userId), eq(bookings.teacherId, userId)),
    })

    const formattedResult = result.map((b) => ({
      id: b.id,
      startAt: b.startAt,
      endAt: b.endAt,
      status: b.status,
      name: b.subject?.name,
      fullTeacherName:
        `${b.teacher?.profile?.firstName ?? ''} ${b.teacher?.profile?.lastName ?? ''}`.trim(),
      avatarUrl: b.teacher?.profile?.avatarUrl,
      isVerified: b.teacher?.teacherProfile?.isVerified,
      averageRating: b.teacher?.teacherProfile?.averageRating,
    }))

    return status(200, { data: formattedResult })
  })

  .get(
    '/:id',
    async ({ params, status }) => {
      const booking = await db.query.bookings.findFirst({
        ...bookingQueryConfig,
        where: (bookings, { eq }) => eq(bookings.id, params.id),
      })

      if (!booking) {
        throw new NotFoundError(`Booking with id ${params.id} not found`)
      }

      const formattedBooking = {
        id: booking.id,
        startAt: booking.startAt,
        endAt: booking.endAt,
        status: booking.status,
        name: booking.subject?.name,
        fullTeacherName:
          `${booking.teacher?.profile?.firstName ?? ''} ${booking.teacher?.profile?.lastName ?? ''}`.trim(),
        avatarUrl: booking.teacher?.profile?.avatarUrl,
        isVerified: booking.teacher?.teacherProfile?.isVerified,
        averageRating: booking.teacher?.teacherProfile?.averageRating,
      }

      return status(200, { data: formattedBooking })
    },
    {
      params: t.Object({
        id: t.String(),
      }),
    }
  )

  .post(
    '',
    async ({ body, getCurrentUser, status }) => {
      const { userId } = await getCurrentUser()
      const startAt = new Date(body.startAt)
      const endAt = new Date(body.endAt)

      const existingBooking = await db.query.bookings.findFirst({
        where: (bookings, { and, eq, lt, gt }) =>
          and(
            eq(bookings.teacherId, body.teacherId),
            lt(bookings.startAt, endAt),
            gt(bookings.endAt, startAt)
          ),
      })

      if (existingBooking) {
        return status(409, 'This teacher is already booked for this time slot')
      }

      const [newBooking] = await db
        .insert(bookings)
        .values({
          ...body,
          studentId: userId,
          startAt,
          endAt,
        })
        .returning()

      return status(201, { data: newBooking })
    },
    {
      body: t.Object({
        teacherId: t.String(),
        subjectId: t.String(),
        startAt: t.String(),
        endAt: t.String(),
      }),
    }
  )

  .put(
    '/:id',
    async ({ params, body, getCurrentUser, status }) => {
      const { userId } = await getCurrentUser()
      const startAt = new Date(body.startAt)
      const endAt = new Date(body.endAt)

      const existingBooking = await db.query.bookings.findFirst({
        where: (bookings, { and, eq, lt, gt, ne }) =>
          and(
            eq(bookings.teacherId, body.teacherId),
            lt(bookings.startAt, endAt),
            gt(bookings.endAt, startAt),
            ne(bookings.id, params.id)
          ),
      })

      if (existingBooking) {
        return status(409, 'This teacher is already booked for this time slot')
      }

      const [updatedBooking] = await db
        .update(bookings)
        .set({
          ...body,
          studentId: userId,
          startAt,
          endAt,
        })
        .where(eq(bookings.id, params.id))
        .returning()

      if (!updatedBooking) {
        throw new NotFoundError(`Booking with id ${params.id} not found`)
      }

      return status(200, { data: updatedBooking })
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        teacherId: t.String(),
        subjectId: t.String(),
        startAt: t.String(),
        endAt: t.String(),
      }),
    }
  )

  .delete(
    '/:id',
    async ({ params, status }) => {
      const [deletedBooking] = await db
        .delete(bookings)
        .where(eq(bookings.id, params.id))
        .returning()

      if (!deletedBooking) {
        throw new NotFoundError(`Booking with id ${params.id} not found`)
      }

      return status(200, { data: deletedBooking })
    },
    {
      params: t.Object({
        id: t.String(),
      }),
    }
  )

export default bookingsRoute
