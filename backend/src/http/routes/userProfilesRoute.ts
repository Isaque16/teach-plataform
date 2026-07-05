import { Elysia, NotFoundError, t } from 'elysia'
import db from '@/db/connection'
import { users, profiles } from '@/db/schema'
import { eq } from 'drizzle-orm'

const userProfilesRoute = new Elysia({ prefix: '/profiles' })
  .post(
    '/signup',
    async ({ body, status }) => {
      const { firstName, lastName, country, bio, email, role } = body

      const values = role ? { email, role } : { email }
      const [user] = await db.insert(users).values(values).returning()

      const [profile] = await db
        .insert(profiles)
        .values({
          userId: user.id,
          firstName,
          lastName,
          country,
          bio,
        })
        .returning()

      return status(201, {
        user,
        profile,
      })
    },
    {
      body: t.Object({
        firstName: t.String(),
        lastName: t.String(),
        country: t.String({ length: 100 }),
        bio: t.Optional(t.String({ maxLength: 500 })),
        email: t.String({ format: 'email' }),
        role: t.Optional(
          t.Enum({ student: 'student', teacher: 'teacher', admin: 'admin' })
        ),
      }),
    }
  )
  .put(
    '/:id',
    async ({ params, body, status }) => {
      const { id } = params
      const { firstName, lastName, country, bio } = body

      const [profile] = await db
        .update(profiles)
        .set({
          firstName,
          lastName,
          country,
          bio,
        })
        .where(eq(profiles.id, id))
        .returning()

      if (!profile) {
        throw new NotFoundError(`Perfil com ID ${id} não encontrado`)
      }

      return status(200, profile)
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        firstName: t.String(),
        lastName: t.String(),
        country: t.String({ length: 100 }),
        bio: t.Optional(t.String({ maxLength: 500 })),
      }),
    }
  )

export default userProfilesRoute
