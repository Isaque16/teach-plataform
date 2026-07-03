import { Elysia, t } from 'elysia'
import { auth } from '@/http/auth'
import db from '@/db/connection'
import {
  bookings,
  profiles,
  subjects,
  teacherProfiles,
  users,
} from '@/db/schema'
import { and, eq, gt, lt, or, sql } from 'drizzle-orm'

const bookingsRoute = new Elysia({ prefix: '/bookings' })
  .use(auth)
  .get('', async ({ getCurrentUser, status }) => {
    const { userId } = await getCurrentUser()

    const result = await db
      .select({
        id: bookings.id,
        startAt: bookings.startAt,
        endAt: bookings.endAt,
        status: bookings.status,
        name: subjects.name,
        fullTeacherName: sql<string>`CONCAT(${profiles.firstName} || ' ' || ${profiles.lastName})`,
        avatarUrl: profiles.avatarUrl,
        isVerified: teacherProfiles.isVerified,
        averageRating: teacherProfiles.averageRating,
      })
      .from(bookings)
      .innerJoin(subjects, eq(bookings.subjectId, subjects.id))
      .innerJoin(users, eq(bookings.teacherId, users.id))
      .innerJoin(teacherProfiles, eq(users.id, teacherProfiles.userId))
      .innerJoin(profiles, eq(users.id, profiles.userId))
      .where(
        or(
          eq(bookings.studentId, Number(userId)),
          eq(bookings.teacherId, Number(userId))
        )
      )

    return status(200, { data: result })
  })

  .get(
    '/:id',
    async ({ params, status }) => {
      const [result] = await db
        .select({
          startAt: bookings.startAt,
          endAt: bookings.endAt,
          status: bookings.status,
          name: subjects.name,
          fullTeacherName: sql<string>`CONCAT(${profiles.firstName} || ' ' || ${profiles.lastName})`,
          avatarUrl: profiles.avatarUrl,
          isVerified: teacherProfiles.isVerified,
          averageRating: teacherProfiles.averageRating,
        })
        .from(bookings)
        .innerJoin(subjects, eq(bookings.subjectId, subjects.id))
        .innerJoin(users, eq(bookings.teacherId, users.id))
        .innerJoin(teacherProfiles, eq(users.id, teacherProfiles.userId))
        .innerJoin(profiles, eq(users.id, profiles.userId))
        .where(eq(bookings.id, params.id))

      if (!result) {
        return status(404, 'Booking not found')
      }

      return status(200, { data: result })
    },
    {
      params: t.Object({
        id: t.Numeric(),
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
        where: and(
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
          studentId: Number(userId),
          startAt,
          endAt,
        })
        .returning()

      return status(201, { data: newBooking })
    },
    {
      body: t.Object({
        teacherId: t.Number(),
        subjectId: t.Number(),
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
        where: and(
          eq(bookings.teacherId, body.teacherId),
          lt(bookings.startAt, endAt),
          gt(bookings.endAt, startAt),
          sql`${bookings.id} <> ${params.id}`
        ),
      })

      if (existingBooking) {
        return status(409, 'This teacher is already booked for this time slot')
      }

      const [updatedBooking] = await db
        .update(bookings)
        .set({
          ...body,
          studentId: Number(userId),
          startAt,
          endAt,
        })
        .where(eq(bookings.id, params.id))
        .returning()

      if (!updatedBooking) {
        return status(404, 'Booking not found')
      }

      return status(200, { data: updatedBooking })
    },
    {
      params: t.Object({
        id: t.Numeric(),
      }),
      body: t.Object({
        teacherId: t.Number(),
        subjectId: t.Number(),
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
        return status(404, 'Booking not found')
      }

      return status(200, { data: deletedBooking })
    },
    {
      params: t.Object({
        id: t.Numeric(),
      }),
    }
  )

export default bookingsRoute
