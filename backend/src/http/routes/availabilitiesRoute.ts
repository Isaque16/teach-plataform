import { Elysia, NotFoundError, t } from 'elysia'
import db from '@/db/connection'
import { availabilities } from '@/db/schema'
import { eq } from 'drizzle-orm'

const availabilitiesRoute = new Elysia({ prefix: '/availabilities' })
  .onError(({ code, status, params }) => {
    if (code === 'NOT_FOUND') {
      return status(404, {
        message: `Availability with id ${params.id} not found`,
      })
    }
  })

  .get('', () => db.select().from(availabilities))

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
    async ({ body, status }) => {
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
        dayOfWeek: t.Number(),
        startTime: t.String(),
        endTime: t.String(),
      }),
    }
  )

  .put(
    '/:id',
    async ({ params: { id }, body, status }) => {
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
        dayOfWeek: t.Number(),
        startTime: t.String(),
        endTime: t.String(),
      }),
    }
  )

  .delete(
    '/:id',
    async ({ params: { id }, status }) => {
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
    }
  )

export default availabilitiesRoute
