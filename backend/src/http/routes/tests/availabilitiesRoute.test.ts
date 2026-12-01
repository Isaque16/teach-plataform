import { afterAll, beforeAll, describe, expect, it } from 'bun:test'
import { Elysia } from 'elysia'
import { eq, inArray } from 'drizzle-orm'

import db from '@/db/connection'
import { availabilities, profiles, teacherProfiles, users } from '@/db/schema'
import availabilitiesRoute from '@/http/routes/availabilitiesRoute'

const BASE_URL = 'http://localhost/api/availabilities'
const app = new Elysia({ prefix: '/api' }).use(availabilitiesRoute)
const availabilityIds: string[] = []
let teacherId: string
let teacherUserId: string

const tomorrow = new Date()
tomorrow.setUTCHours(0, 0, 0, 0)
tomorrow.setUTCDate(tomorrow.getUTCDate() + 1)
const lessonDate = tomorrow.toISOString().slice(0, 10)

function request(path = '', init?: RequestInit) {
  return app.handle(new Request(`${BASE_URL}${path}`, init))
}

beforeAll(async () => {
  const [teacherUser] = await db
    .insert(users)
    .values({
      email: `availability-${crypto.randomUUID()}@example.test`,
      role: 'teacher',
    })
    .returning()
  teacherUserId = teacherUser.id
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
  if (teacherUserId) {
    await db.delete(users).where(eq(users.id, teacherUserId))
  }
})

describe('Availabilities Router', () => {
  it('creates, reads, updates, and deletes a recurring availability', async () => {
    const body = {
      teacherId,
      dayOfWeek: tomorrow.getUTCDay(),
      startTime: '09:00',
      endTime: '11:00',
    }
    const createdResponse = await request('', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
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

    const updateResponse = await request(`/${availability.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, startTime: '10:00', endTime: '12:00' }),
    })
    expect(updateResponse.status).toBe(200)

    const deleteResponse = await request(`/${availability.id}`, {
      method: 'DELETE',
    })
    expect(deleteResponse.status).toBe(200)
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
