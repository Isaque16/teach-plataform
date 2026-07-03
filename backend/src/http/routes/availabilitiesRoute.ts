import { Elysia, t } from 'elysia'
import db from '@/db/connection'
import { availabilities } from '@/db/schema'
import { eq } from 'drizzle-orm'

const availabilitiesRoute = new Elysia({ prefix: '/availabilities' })
  .get('', async () => db.select().from(availabilities))

  .get(
    '/:id',
    async ({ params: { id } }) => {
      return db.select().from(availabilities).where(eq(availabilities.id, id))
    },
    {
      params: t.Object({
        id: t.Numeric(),
      }),
    }
  )

  .post(
    '',
    async ({ body, status }) => {
      const [newAvailability] = await db
        .insert(availabilities)
        .values(body)
        .returning()
      return status(201, newAvailability)
    },
    {
      body: t.Object({
        teacherId: t.Number(),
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
        return status(404, 'Availability not found')
      }

      return status(200, updatedAvailability)
    },
    {
      params: t.Object({
        id: t.Numeric(),
      }),
      body: t.Object({
        teacherId: t.Number(),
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
        return status(404, 'Availability not found')
      }

      return status(200, deletedAvailability)
    },
    {
      params: t.Object({
        id: t.Numeric(),
      }),
    }
  )

export default availabilitiesRoute
