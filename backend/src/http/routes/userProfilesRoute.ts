import { Elysia, t, type Static } from 'elysia'
import { and, eq } from 'drizzle-orm'

import db from '@/db/connection'
import { plans, profiles } from '@/db/schema'
import { auth } from '@/http/auth'
import { profileFieldsSchema, resolveProfileValues } from '@/http/lib/profile'

const profileBodySchema = t.Intersect([
  profileFieldsSchema,
  t.Object({
    planId: t.Optional(t.Union([t.String({ minLength: 1 }), t.Null()])),
  }),
])

type ProfileBody = Static<typeof profileBodySchema>

async function saveProfile(userId: string, body: ProfileBody) {
  const existing = await db.query.profiles.findFirst({
    where: (fields, { eq }) => eq(fields.userId, userId),
  })
  const values = resolveProfileValues(userId, body, existing)

  if (!values) {
    return {
      status: 422 as const,
      body: {
        code: 'INVALID_PROFILE_NAME' as const,
        message:
          'Provide a name with each name part no longer than 100 characters.',
      },
    }
  }

  if (
    existing &&
    body.planId !== undefined &&
    body.planId !== existing.planId
  ) {
    return {
      status: 422 as const,
      body: {
        code: 'USE_STUDENT_PLAN_ENDPOINT' as const,
        message: 'Change your plan through PUT /api/students/:id/plan.',
      },
    }
  }

  if (body.planId) {
    const [plan] = await db
      .select({ id: plans.id })
      .from(plans)
      .where(and(eq(plans.id, body.planId), eq(plans.isActive, true)))
      .limit(1)

    if (!plan) {
      return {
        status: 422 as const,
        body: {
          code: 'INVALID_PLAN' as const,
          message: 'The selected plan does not exist or is inactive.',
        },
      }
    }
  }

  const [profile] = await db
    .insert(profiles)
    .values({
      ...values,
      planId:
        body.planId === undefined ? (existing?.planId ?? null) : body.planId,
    })
    .onConflictDoUpdate({
      target: profiles.userId,
      set: {
        firstName: values.firstName,
        lastName: values.lastName,
        avatarUrl: values.avatarUrl,
        country: values.country,
        timezone: values.timezone,
        bio: values.bio,
        ...(body.planId !== undefined ? { planId: body.planId } : {}),
      },
    })
    .returning()

  return {
    status: (existing ? 200 : 201) as 200 | 201,
    body: { profile },
  }
}

const userProfilesRoute = new Elysia({ prefix: '/profile' })
  .use(auth)
  .post(
    '',
    async ({ body, user, status }) => {
      if (user.role !== 'student') {
        return status(403, {
          code: 'FORBIDDEN' as const,
          message: 'Only students can create or update a student profile.',
        })
      }

      const result = await saveProfile(user.id, body)
      return status(result.status, result.body)
    },
    { body: profileBodySchema, auth: true }
  )
  .put(
    '',
    async ({ body, user, status }) => {
      if (user.role !== 'student') {
        return status(403, {
          code: 'FORBIDDEN' as const,
          message: 'Only students can create or update a student profile.',
        })
      }

      const result = await saveProfile(user.id, body)
      return status(result.status, result.body)
    },
    { body: profileBodySchema, auth: true }
  )

export default userProfilesRoute
