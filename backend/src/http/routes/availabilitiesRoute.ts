import { Elysia, NotFoundError, t } from 'elysia'
import db from '@/db/connection'
import { availabilities, bookings, teacherProfiles } from '@/db/schema'
import { and, eq, gt, lt, ne } from 'drizzle-orm'
import { auth } from '@/http/auth'
import {
  getSlotDurationMinutes,
  isValidIsoDate,
  zonedDateTimeToUtc,
} from '@/http/scheduling'

const DATE_RANGE_DAYS = 90

function addDays(date: string, days: number) {
  const result = new Date(`${date}T00:00:00.000Z`)
  result.setUTCDate(result.getUTCDate() + days)
  return result.toISOString().slice(0, 10)
}

async function ownsTeacherProfile(userId: string, teacherId: string) {
  const teacher = await db.query.teacherProfiles.findFirst({
    columns: { id: true },
    where: and(
      eq(teacherProfiles.id, teacherId),
      eq(teacherProfiles.userId, userId)
    ),
  })
  return Boolean(teacher)
}

async function ownsAvailability(userId: string, availabilityId: string) {
  const availability = await db.query.availabilities.findFirst({
    where: eq(availabilities.id, availabilityId),
    with: { teacherProfile: { columns: { userId: true } } },
  })
  return availability?.teacherProfile?.userId === userId
}

const availabilitiesRoute = new Elysia({ prefix: '/availabilities' })
  .use(auth)
  .onError(({ code, status, params }) => {
    if (code === 'NOT_FOUND') {
      return status(404, {
        message: `Availability with id ${params.id} not found`,
      })
    }
  })

  .get(
    '',
    async ({ query, status }) => {
      const { teacherId, startDate, endDate } = query
      if (!teacherId) {
        return status(400, { message: 'teacherId is required' })
      }

      const today = new Date().toISOString().slice(0, 10)
      const firstDate = startDate ?? today
      const lastDate = endDate ?? addDays(firstDate, 29)
      if (
        !isValidIsoDate(firstDate) ||
        !isValidIsoDate(lastDate) ||
        firstDate > lastDate
      ) {
        return status(400, { message: 'Dates must be valid YYYY-MM-DD values' })
      }
      const rangeLength =
        (Date.parse(`${lastDate}T00:00:00.000Z`) -
          Date.parse(`${firstDate}T00:00:00.000Z`)) /
          86_400_000 +
        1
      if (rangeLength > DATE_RANGE_DAYS) {
        return status(400, {
          message: `Date range cannot exceed ${DATE_RANGE_DAYS} days`,
        })
      }

      const teacher = await db.query.teacherProfiles.findFirst({
        where: eq(teacherProfiles.id, teacherId),
        with: { user: { with: { profile: true } } },
      })
      if (!teacher) {
        return status(404, { message: `Teacher ${teacherId} not found` })
      }

      const timeZone = teacher.user.profile?.timezone ?? 'UTC'
      const firstInstant = zonedDateTimeToUtc(firstDate, '00:00', timeZone)
      const lastInstant = zonedDateTimeToUtc(
        addDays(lastDate, 1),
        '00:00',
        timeZone
      )
      if (!firstInstant || !lastInstant) {
        return status(400, {
          message: 'Date range is invalid for teacher timezone',
        })
      }

      const [weeklyWindows, existingBookings] = await Promise.all([
        db.query.availabilities.findMany({
          where: eq(availabilities.teacherId, teacherId),
        }),
        db.query.bookings.findMany({
          columns: { startAt: true, endAt: true },
          where: and(
            eq(bookings.teacherId, teacher.userId),
            ne(bookings.status, 'canceled'),
            lt(bookings.startAt, lastInstant),
            gt(bookings.endAt, firstInstant)
          ),
        }),
      ])

      const slots: {
        availabilityId: string
        teacherId: string
        startAt: string
        endAt: string
      }[] = []
      const now = Date.now()
      for (let date = firstDate; date <= lastDate; date = addDays(date, 1)) {
        const day = new Date(`${date}T00:00:00.000Z`).getUTCDay()
        for (const window of weeklyWindows) {
          if (window.dayOfWeek !== day) continue
          const [startHour, startMinute] = window.startTime
            .slice(0, 5)
            .split(':')
            .map(Number)
          const [endHour, endMinute] = window.endTime
            .slice(0, 5)
            .split(':')
            .map(Number)
          const startTotal = startHour * 60 + startMinute
          const endTotal = endHour * 60 + endMinute
          for (
            let minute = startTotal;
            minute + getSlotDurationMinutes() <= endTotal;
            minute += getSlotDurationMinutes()
          ) {
            const startTime = `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`
            const endMinuteOfDay = minute + getSlotDurationMinutes()
            const endTime = `${String(Math.floor(endMinuteOfDay / 60)).padStart(2, '0')}:${String(endMinuteOfDay % 60).padStart(2, '0')}`
            const slotStart = zonedDateTimeToUtc(date, startTime, timeZone)
            const slotEnd = zonedDateTimeToUtc(date, endTime, timeZone)
            if (!slotStart || !slotEnd || slotStart.getTime() <= now) continue
            const isBooked = existingBookings.some(
              (booking) =>
                booking.startAt < slotEnd && booking.endAt > slotStart
            )
            if (isBooked) continue
            slots.push({
              availabilityId: window.id,
              teacherId,
              startAt: slotStart.toISOString(),
              endAt: slotEnd.toISOString(),
            })
          }
        }
      }

      slots.sort((left, right) => left.startAt.localeCompare(right.startAt))
      return status(200, { data: slots })
    },
    {
      query: t.Object({
        teacherId: t.Optional(t.String()),
        startDate: t.Optional(t.String()),
        endDate: t.Optional(t.String()),
      }),
    }
  )

  .get(
    '/:id',
    async ({ params: { id }, status }) => {
      const availability = await db.query.availabilities.findFirst({
        where: (field, { eq }) => eq(field.id, id),
      })
      if (!availability) {
        return status(404, { message: `Availability with id ${id} not found` })
      }
      return status(200, availability)
    },
    { params: t.Object({ id: t.String() }) }
  )

  .post(
    '',
    async ({ body, user, status }) => {
      if (user.role !== 'teacher') {
        return status(403, { message: 'Only teachers can manage availability' })
      }
      if (!(await ownsTeacherProfile(user.id, body.teacherId))) {
        return status(403, {
          message: 'You can only manage your own availability',
        })
      }
      if (body.startTime >= body.endTime) {
        return status(400, { message: 'endTime must be later than startTime' })
      }

      const [newAvailability] = await db
        .insert(availabilities)
        .values(body)
        .returning()
      return status(201, {
        message: 'Availability created successfully',
        data: newAvailability,
      })
    },
    {
      body: t.Object({
        teacherId: t.String(),
        dayOfWeek: t.Integer({ minimum: 0, maximum: 6 }),
        startTime: t.String({ pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' }),
        endTime: t.String({ pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' }),
      }),
      auth: true,
    }
  )

  .put(
    '/:id',
    async ({ params: { id }, body, user, status }) => {
      if (user.role !== 'teacher') {
        return status(403, { message: 'Only teachers can manage availability' })
      }
      if (
        !(await ownsTeacherProfile(user.id, body.teacherId)) ||
        !(await ownsAvailability(user.id, id))
      ) {
        return status(403, {
          message: 'You can only manage your own availability',
        })
      }
      if (body.startTime >= body.endTime) {
        return status(400, { message: 'endTime must be later than startTime' })
      }

      const [updatedAvailability] = await db
        .update(availabilities)
        .set(body)
        .where(eq(availabilities.id, id))
        .returning()

      if (!updatedAvailability) {
        throw new NotFoundError()
      }

      return status(200, {
        message: 'Availability updated successfully',
        data: updatedAvailability,
      })
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        teacherId: t.String(),
        dayOfWeek: t.Integer({ minimum: 0, maximum: 6 }),
        startTime: t.String({ pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' }),
        endTime: t.String({ pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' }),
      }),
      auth: true,
    }
  )

  .delete(
    '/:id',
    async ({ params: { id }, user, status }) => {
      if (user.role !== 'teacher' || !(await ownsAvailability(user.id, id))) {
        return status(403, {
          message: 'You can only manage your own availability',
        })
      }

      const [deletedAvailability] = await db
        .delete(availabilities)
        .where(eq(availabilities.id, id))
        .returning()

      if (!deletedAvailability) {
        throw new NotFoundError()
      }

      return status(200, {
        message: 'Availability deleted successfully',
        data: deletedAvailability,
      })
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      auth: true,
    }
  )

export default availabilitiesRoute
