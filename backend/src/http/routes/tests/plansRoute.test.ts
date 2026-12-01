import { afterAll, describe, expect, it } from 'bun:test'
import { Elysia, t } from 'elysia'
import { eq, inArray } from 'drizzle-orm'
import { SignJWT } from 'jose'

import db from '@/db/connection'
import { bookings, plans, profiles, subjects, users } from '@/db/schema'
import { env } from '@/env'
import { auth } from '@/http/auth'
import plansRoute from '@/http/routes/plansRoute'

const API = 'http://localhost/api'
const app = new Elysia({ prefix: '/api' }).use(plansRoute)
const sessionApp = new Elysia().use(auth).get(
  '/session',
  async ({ query, signUser }) => ({
    token: await signUser({ sub: query.userId, role: query.role }),
  }),
  {
    query: t.Object({
      userId: t.String(),
      role: t.Union([t.Literal('student'), t.Literal('teacher')]),
    }),
  }
)
const userIds: string[] = []
const planIds: string[] = []
const bookingIds: string[] = []
const subjectIds: string[] = []

async function createUser(role: 'student' | 'teacher') {
  const [user] = await db
    .insert(users)
    .values({
      email: `plans-${role}-${crypto.randomUUID()}@example.test`,
      role,
    })
    .returning()
  userIds.push(user.id)
  const response = await sessionApp.handle(
    new Request(`http://localhost/session?userId=${user.id}&role=${role}`)
  )
  const { token } = await response.json()
  return { user, token: token as string }
}

async function createPlan(
  title: string,
  price: string,
  lessonsPerMonth: number,
  isActive = true,
  features: string[] = []
) {
  const [plan] = await db
    .insert(plans)
    .values({
      title: `${title} ${crypto.randomUUID()}`,
      category: 'popular',
      description: 'Plan route integration test',
      price,
      lessonsPerMonth,
      currency: 'USD',
      features,
      isActive,
    })
    .returning()
  planIds.push(plan.id)
  return plan
}

function request(path: string, init?: RequestInit) {
  return app.handle(new Request(`${API}${path}`, init))
}

function putPlanRequest(token: string, studentId: string, planId: string) {
  return request(`/students/${studentId}/plan`, {
    method: 'PUT',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ planId }),
  })
}

afterAll(async () => {
  if (bookingIds.length) {
    await db.delete(bookings).where(inArray(bookings.id, bookingIds))
  }
  if (subjectIds.length) {
    await db.delete(subjects).where(inArray(subjects.id, subjectIds))
  }
  if (userIds.length) await db.delete(users).where(inArray(users.id, userIds))
  if (planIds.length) await db.delete(plans).where(inArray(plans.id, planIds))
})

describe('Plans endpoints', () => {
  it('lists active plans by numeric price with a 24-hour cache', async () => {
    const higherPlan = await createPlan('Higher', '100.00', 12)
    const lowerPlan = await createPlan('Lower', '9.99', 4, true, [
      'Video lessons',
      'Reviews',
    ])
    const inactivePlan = await createPlan('Inactive', '1.00', 1, false)

    const response = await request('/plans')
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('public, max-age=86400')
    const data = await response.json()
    const listedIds = data.map((plan: { id: string }) => plan.id)
    expect(listedIds).toContain(lowerPlan.id)
    expect(listedIds).toContain(higherPlan.id)
    expect(listedIds).not.toContain(inactivePlan.id)
    expect(listedIds.indexOf(lowerPlan.id)).toBeLessThan(
      listedIds.indexOf(higherPlan.id)
    )
    expect(
      data.find((plan: { id: string }) => plan.id === lowerPlan.id)
    ).toMatchObject({
      name: lowerPlan.title,
      price: 9.99,
      currency: 'USD',
      lessonsPerMonth: 4,
      features: ['Video lessons', 'Reviews'],
    })
  })

  it('updates only the authenticated student plan and rejects downgrades below booked usage', async () => {
    const student = await createUser('student')
    const otherStudent = await createUser('student')
    const teacher = await createUser('teacher')
    const currentPlan = await createPlan('Current', '30.00', 10)
    const smallPlan = await createPlan('Small', '10.00', 2)
    const suitablePlan = await createPlan('Suitable', '20.00', 4)
    const inactivePlan = await createPlan('Inactive', '5.00', 20, false)
    const [profile] = await db
      .insert(profiles)
      .values({
        userId: student.user.id,
        firstName: 'Plan',
        lastName: 'Student',
        planId: currentPlan.id,
      })
      .returning()
    const otherProfile = await db
      .insert(profiles)
      .values({
        userId: otherStudent.user.id,
        firstName: 'Other',
        lastName: 'Student',
      })
      .returning()
    expect(otherProfile).toHaveLength(1)

    const [subject] = await db
      .insert(subjects)
      .values({
        name: `Plan subject ${crypto.randomUUID()}`,
        slug: `plan-subject-${crypto.randomUUID()}`,
      })
      .returning()
    subjectIds.push(subject.id)
    const monthStart = new Date()
    monthStart.setUTCDate(1)
    monthStart.setUTCHours(0, 0, 0, 0)
    for (let index = 0; index < 3; index++) {
      const startAt = new Date(monthStart.getTime() + (index + 1) * 60_000)
      const [booking] = await db
        .insert(bookings)
        .values({
          studentId: student.user.id,
          teacherId: teacher.user.id,
          subjectId: subject.id,
          startAt,
          endAt: new Date(startAt.getTime() + 60 * 60_000),
          status: 'confirmed',
        })
        .returning()
      bookingIds.push(booking.id)
    }

    expect(
      (
        await request(`/students/${student.user.id}/plan`, {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ planId: suitablePlan.id }),
        })
      ).status
    ).toBe(401)
    expect(
      (
        await putPlanRequest(
          student.token,
          otherStudent.user.id,
          suitablePlan.id
        )
      ).status
    ).toBe(403)
    expect(
      (await putPlanRequest(teacher.token, student.user.id, suitablePlan.id))
        .status
    ).toBe(403)
    expect(
      (await putPlanRequest(student.token, student.user.id, 'missing-plan'))
        .status
    ).toBe(404)
    expect(
      (await putPlanRequest(student.token, student.user.id, inactivePlan.id))
        .status
    ).toBe(404)

    const downgrade = await putPlanRequest(
      student.token,
      student.user.id,
      smallPlan.id
    )
    expect(downgrade.status).toBe(409)
    expect(
      (
        await db.query.profiles.findFirst({
          where: eq(profiles.id, profile.id),
        })
      )?.planId
    ).toBe(currentPlan.id)

    const upgrade = await putPlanRequest(
      student.token,
      student.user.id,
      suitablePlan.id
    )
    expect(upgrade.status).toBe(200)
    expect((await upgrade.json()).data).toMatchObject({
      profile: { planId: suitablePlan.id },
      plan: { id: suitablePlan.id, name: suitablePlan.title },
    })
  })
})
