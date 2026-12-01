import { afterAll, beforeAll, describe, expect, it } from 'bun:test'
import { Elysia, t } from 'elysia'
import { inArray } from 'drizzle-orm'

import db from '@/db/connection'
import { availabilities, profiles, teacherProfiles, users } from '@/db/schema'
import { auth } from '@/http/auth'
import availabilitiesRoute from '@/http/routes/availabilitiesRoute'

const BASE_URL = 'http://localhost/api/availabilities'
const app = new Elysia({ prefix: '/api' }).use(availabilitiesRoute)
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
const availabilityIds: string[] = []
const userIds: string[] = []
let teacherId: string
let teacherToken: string

const tomorrow = new Date()
tomorrow.setUTCHours(0, 0, 0, 0)
tomorrow.setUTCDate(tomorrow.getUTCDate() + 1)
const lessonDate = tomorrow.toISOString().slice(0, 10)

function request(path = '', init?: RequestInit, token?: string) {
  const headers = new Headers(init?.headers)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  return app.handle(new Request(`${BASE_URL}${path}`, { ...init, headers }))
}

beforeAll(async () => {
  const [teacherUser] = await db
    .insert(users)
    .values({
      email: `availability-${crypto.randomUUID()}@example.test`,
      role: 'teacher',
    })
    .returning()
  userIds.push(teacherUser.id)
  const sessionResponse = await sessionApp.handle(
    new Request(
      `http://localhost/session?userId=${teacherUser.id}&role=teacher`
    )
  )
  teacherToken = (await sessionResponse.json()).token
  await db.insert(profiles).values({
    userId: teacherUser.id,
    firstName: 'Availability',
    lastName: 'Test',
    timezone: 'UTC',
  })
  const [teacherProfile] = await db
    .insert(teacherProfiles)
    .values({ userId: teacherUser.id, hourlyRate: '40.00' })
    .returning()
  teacherId = teacherProfile.id
})

afterAll(async () => {
  if (availabilityIds.length) {
    await db
      .delete(availabilities)
      .where(inArray(availabilities.id, availabilityIds))
  }
  if (userIds.length) await db.delete(users).where(inArray(users.id, userIds))
})

describe('Availabilities Router', () => {
  it('creates, reads, updates, and deletes a recurring availability', async () => {
    const body = {
      teacherId,
      dayOfWeek: tomorrow.getUTCDay(),
      startTime: '09:00',
      endTime: '11:00',
    }
    const createdResponse = await request(
      '',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
      teacherToken
    )
    expect(createdResponse.status).toBe(201)
    const created = await createdResponse.json()
    const availability = created.data
    availabilityIds.push(availability.id)

    const getResponse = await request(`/${availability.id}`)
    expect(getResponse.status).toBe(200)
    expect(await getResponse.json()).toMatchObject({
      id: availability.id,
      teacherId,
      dayOfWeek: body.dayOfWeek,
    })

    const updateResponse = await request(
      `/${availability.id}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, startTime: '10:00', endTime: '12:00' }),
      },
      teacherToken
    )
    expect(updateResponse.status).toBe(200)

    const deleteResponse = await request(
      `/${availability.id}`,
      {
        method: 'DELETE',
      },
      teacherToken
    )
    expect(deleteResponse.status).toBe(200)
    availabilityIds.pop()
  })

  it('requires an authenticated owner to change availability', async () => {
    const body = {
      teacherId,
      dayOfWeek: tomorrow.getUTCDay(),
      startTime: '09:00',
      endTime: '10:00',
    }

    expect(
      (
        await request('', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
      ).status
    ).toBe(401)

    const otherTeacher = await db
      .insert(users)
      .values({
        email: `availability-other-${crypto.randomUUID()}@example.test`,
        role: 'teacher',
      })
      .returning()
    userIds.push(otherTeacher[0].id)
    const otherSession = await sessionApp.handle(
      new Request(
        `http://localhost/session?userId=${otherTeacher[0].id}&role=teacher`
      )
    )
    const otherToken = (await otherSession.json()).token as string
    const forbidden = await request(
      '',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
      otherToken
    )
    expect(forbidden.status).toBe(403)

    const created = await request(
      '',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
      teacherToken
    )
    const availabilityId = (await created.json()).data.id as string
    availabilityIds.push(availabilityId)

    const updateForbidden = await request(
      `/${availabilityId}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, startTime: '10:00', endTime: '11:00' }),
      },
      otherToken
    )
    expect(updateForbidden.status).toBe(403)

    const deleteForbidden = await request(
      `/${availabilityId}`,
      { method: 'DELETE' },
      otherToken
    )
    expect(deleteForbidden.status).toBe(403)

    const cleanup = await request(
      `/${availabilityId}`,
      { method: 'DELETE' },
      teacherToken
    )
    expect(cleanup.status).toBe(200)
    availabilityIds.pop()
  })

  it('returns only future, available 60-minute slots in chronological order', async () => {
    const [availability] = await db
      .insert(availabilities)
      .values({
        teacherId,
        dayOfWeek: tomorrow.getUTCDay(),
        startTime: '09:00',
        endTime: '11:00',
      })
      .returning()
    availabilityIds.push(availability.id)

    const response = await request(
      `?teacherId=${teacherId}&startDate=${lessonDate}&endDate=${lessonDate}`
    )
    expect(response.status).toBe(200)
    const { data } = await response.json()
    expect(data).toHaveLength(2)
    expect(data[0]).toMatchObject({
      availabilityId: availability.id,
      startAt: `${lessonDate}T09:00:00.000Z`,
      endAt: `${lessonDate}T10:00:00.000Z`,
    })
    expect(data[0].startAt < data[1].startAt).toBe(true)
  })

  it('rejects invalid date ranges and unknown teachers', async () => {
    const invalidDate = await request(
      `?teacherId=${teacherId}&startDate=2025-02-30`
    )
    expect(invalidDate.status).toBe(400)

    const unknownTeacher = await request(
      `?teacherId=missing-teacher&startDate=${lessonDate}`
    )
    expect(unknownTeacher.status).toBe(404)

    const missingTeacher = await request(`?startDate=${lessonDate}`)
    expect(missingTeacher.status).toBe(400)
  })
})
