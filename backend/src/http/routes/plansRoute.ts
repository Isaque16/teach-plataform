import { Elysia, t } from 'elysia'
import { and, asc, count, eq, gte, lt, ne, sql } from 'drizzle-orm'

import db from '@/db/connection'
import { bookings, plans, profiles } from '@/db/schema'
import { auth } from '@/http/auth'

const plansRoute = new Elysia()
  .get(
    '/plans',
    async ({ set }) => {
      set.headers['cache-control'] = 'public, max-age=86400'
      const result = await db
        .select()
        .from(plans)
        .where(eq(plans.isActive, true))
        .orderBy(sql`${plans.price}::numeric`)

      return result.map((plan) => ({
        ...plan,
        name: plan.title,
        price: Number(plan.price),
      }))
    },
    {
      response: t.Array(
        t.Object({
          id: t.String(),
          title: t.String(),
          name: t.String(),
          category: t.Union([
            t.Literal('featured'),
            t.Literal('popular'),
            t.Literal('new'),
          ]),
          description: t.String(),
          price: t.Number(),
          currency: t.String(),
          lessonsPerMonth: t.Number(),
          features: t.Array(t.String()),
          isActive: t.Boolean(),
        })
      ),
    }
  )
  .use(auth)
  .put(
    '/students/:id/plan',
    async ({ params, body, user, status }) => {
      if (user.role !== 'student' || user.id !== params.id) {
        return status(403, {
          message: 'Students can only update their own plan',
        })
      }

      const plan = await db.query.plans.findFirst({
        where: and(eq(plans.id, body.planId), eq(plans.isActive, true)),
      })
      if (!plan) return status(404, { message: 'Active plan not found' })

      const result = await db.transaction(async (tx) => {
        await tx.execute(
          sql`SELECT pg_advisory_xact_lock(hashtextextended(${'student:' + user.id}, 0))`
        )

        const [profile] = await tx
          .select({ id: profiles.id, planId: profiles.planId })
          .from(profiles)
          .where(eq(profiles.userId, user.id))
          .limit(1)
        if (!profile) return { error: 'profile-not-found' as const }

        if (profile.planId !== plan.id) {
          const now = new Date()
          const monthStart = new Date(
            Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
          )
          const monthEnd = new Date(
            Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)
          )
          const [bookingCount] = await tx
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

          if (bookingCount.value > plan.lessonsPerMonth) {
            return { error: 'booking-limit-exceeded' as const }
          }
        }

        const [updatedProfile] = await tx
          .update(profiles)
          .set({ planId: plan.id })
          .where(eq(profiles.id, profile.id))
          .returning()

        if (!updatedProfile) return { error: 'profile-not-found' as const }
        return { profile: updatedProfile }
      })

      if ('error' in result && result.error === 'profile-not-found') {
        return status(404, { message: 'Student profile not found' })
      }
      if ('error' in result && result.error === 'booking-limit-exceeded') {
        return status(409, {
          message:
            'The new plan limit is lower than the lessons already booked this month',
        })
      }

      return status(200, {
        data: {
          profile: result.profile,
          plan: { ...plan, name: plan.title, price: Number(plan.price) },
        },
      })
    },
    {
      params: t.Object({ id: t.String() }),
      body: t.Object({ planId: t.String({ minLength: 1 }) }),
      auth: true,
    }
  )

export default plansRoute
