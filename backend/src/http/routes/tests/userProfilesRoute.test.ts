import { afterAll, describe, expect, it } from 'bun:test'
import { Elysia, t } from 'elysia'
import { eq, inArray } from 'drizzle-orm'

import db from '@/db/connection'
import {
  plans,
  profiles,
  subjects,
  teacherProfiles,
  teacherSubjects,
  users,
} from '@/db/schema'
import { auth } from '@/http/auth'
import { getProfile } from '@/http/routes/getProfile'
import teachersRoute from '@/http/routes/teachersRoute'
import userProfilesRoute from '@/http/routes/userProfilesRoute'

const API = 'http://localhost/api'
const userIds: string[] = []
const planIds: string[] = []
const subjectIds: string[] = []
const app = new Elysia({ prefix: '/api' })
  .use(getProfile)
  .use(userProfilesRoute)
  .use(teachersRoute)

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

async function createUser(role: 'student' | 'teacher') {
  const [user] = await db
    .insert(users)
    .values({ email: `profile-${crypto.randomUUID()}@example.test`, role })
    .returning()
  userIds.push(user.id)

  const response = await sessionApp.handle(
    new Request(`http://localhost/session?userId=${user.id}&role=${role}`)
  )
  const { token } = await response.json()

  return { user, token: token as string }
}

function request(
  path: string,
  token?: string,
  method = 'GET',
  body?: Record<string, unknown>
) {
  return app.handle(
    new Request(`${API}${path}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
  )
}

afterAll(async () => {
  if (userIds.length > 0) {
    await db.delete(users).where(inArray(users.id, userIds))
  }
  if (subjectIds.length > 0) {
    await db.delete(subjects).where(inArray(subjects.id, subjectIds))
  }
  if (planIds.length > 0) {
    await db.delete(plans).where(inArray(plans.id, planIds))
  }
})

describe('User profiles', () => {
  it('requires authentication for profile endpoints', async () => {
    expect((await request('/profile')).status).toBe(401)
    expect(
      (await request('/profile', undefined, 'POST', { name: 'Student' })).status
    ).toBe(401)
  })

  it('creates, reads, and updates a student profile and plan', async () => {
    const { user, token } = await createUser('student')
    const [plan] = await db
      .insert(plans)
      .values({
        title: `Plan ${crypto.randomUUID()}`,
        category: 'popular',
        description: 'Test plan',
        price: '10',
      })
      .returning()
    planIds.push(plan.id)

    const created = await request('/profile', token, 'POST', {
      name: 'Ada Lovelace',
      bio: 'Learning mathematics',
      avatar: 'https://example.test/ada.png',
      planId: plan.id,
    })
    expect(created.status).toBe(201)

    const profileResponse = await request('/profile', token)
    const profile = await profileResponse.json()
    expect(profile).toMatchObject({
      id: user.id,
      type: 'student',
      profile: { name: 'Ada Lovelace', bio: 'Learning mathematics' },
      plan: { id: plan.id, title: plan.title },
    })

    const updated = await request('/profile', token, 'PUT', {
      name: 'Ada Byron',
    })
    expect(updated.status).toBe(200)
    expect(await updated.json()).toMatchObject({
      profile: { firstName: 'Ada', lastName: 'Byron', planId: plan.id },
    })
  })

  it('rejects unknown plans without creating a profile', async () => {
    const { user, token } = await createUser('student')
    const response = await request('/profile', token, 'POST', {
      name: 'Test Student',
      planId: 'missing-plan',
    })

    expect(response.status).toBe(422)
    expect(
      await db.query.profiles.findFirst({
        where: (fields, { eq }) => eq(fields.userId, user.id),
      })
    ).toBeUndefined()
  })

  it('creates and updates a teacher profile and subject relationships', async () => {
    const { user, token } = await createUser('teacher')
    const [subject] = await db
      .insert(subjects)
      .values({
        name: `Subject ${crypto.randomUUID()}`,
        slug: `subject-${crypto.randomUUID()}`,
      })
      .returning()
    subjectIds.push(subject.id)

    const created = await request('/teachers', token, 'POST', {
      name: 'Grace Hopper',
      bio: 'Computer science teacher',
      hourlyRate: 75,
      subjects: [subject.slug],
    })
    expect(created.status).toBe(201)
    const createdData = await created.json()
    expect(createdData.data.profile.firstName).toBe('Grace')
    expect(createdData.data.teacher.userId).toBe(user.id)
    expect(createdData.data.subjects).toEqual([
      expect.objectContaining({ id: subject.id, slug: subject.slug }),
    ])

    const updated = await request('/teachers', token, 'PUT', {
      hourlyRate: '80.50',
      subjects: [],
    })
    expect(updated.status).toBe(200)
    expect((await updated.json()).data.teacher.hourlyRate).toBe('80.50')
    expect(
      await db
        .select()
        .from(teacherSubjects)
        .where(eq(teacherSubjects.teacherId, user.id))
    ).toHaveLength(0)
  })

  it('rejects unknown subjects and prevents editing another teacher', async () => {
    const { user: firstUser, token: firstToken } = await createUser('teacher')
    const invalid = await request('/teachers', firstToken, 'POST', {
      name: 'First Teacher',
      hourlyRate: 30,
      subjects: ['unknown-subject'],
    })
    expect(invalid.status).toBe(422)

    const created = await request('/teachers', firstToken, 'POST', {
      name: 'First Teacher',
      hourlyRate: 30,
    })
    expect(created.status).toBe(201)
    const teacherId = (await created.json()).data.teacher.id

    const { token: secondToken } = await createUser('teacher')
    expect(
      (
        await request(`/teachers/${teacherId}`, secondToken, 'PUT', {
          hourlyRate: 40,
        })
      ).status
    ).toBe(404)
    expect(
      (await request(`/teachers/${teacherId}`, secondToken, 'DELETE')).status
    ).toBe(404)

    expect(
      await db.query.teacherProfiles.findFirst({
        where: (fields, { eq }) => eq(fields.userId, firstUser.id),
      })
    ).toBeDefined()
  })

  it('does not let students create teacher profiles', async () => {
    const { token } = await createUser('student')
    expect(
      (
        await request('/teachers', token, 'POST', {
          name: 'Student',
          hourlyRate: 40,
        })
      ).status
    ).toBe(403)
  })
})
