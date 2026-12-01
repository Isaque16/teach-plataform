import { afterAll, describe, expect, it } from 'bun:test'
import { Elysia } from 'elysia'
import { inArray, eq } from 'drizzle-orm'
import { SignJWT } from 'jose'

import db from '@/db/connection'
import {
  availabilities,
  bookings,
  plans,
  profiles,
  subjects,
  teacherProfiles,
  teacherSubjects,
  users,
} from '@/db/schema'
import { env } from '@/env'
import availabilitiesRoute from '@/http/routes/availabilitiesRoute'
import bookingsRoute from '@/http/routes/bookingsRoute'

const API = 'http://localhost/api'
const app = new Elysia({ prefix: '/api' })
  .use(availabilitiesRoute)
  .use(bookingsRoute)
const userIds: string[] = []
const subjectIds: string[] = []
const planIds: string[] = []
const availabilityIds: string[] = []
const bookingIds: string[] = []

const tomorrow = new Date()
tomorrow.setUTCHours(0, 0, 0, 0)
tomorrow.setUTCDate(tomorrow.getUTCDate() + 1)
const lessonDate = tomorrow.toISOString().slice(0, 10)

async function createUser(role: 'student' | 'teacher') {
  const [user] = await db
    .insert(users)
    .values({
      email: `schedule-${role}-${crypto.randomUUID()}@example.test`,
      role,
    })
    .returning()
  userIds.push(user.id)
  await db.insert(profiles).values({
    userId: user.id,
    firstName: role === 'student' ? 'Student' : 'Teacher',
    lastName: 'Scheduling Test',
    timezone: 'UTC',
  })
  return user
}

async function createFixtures() {
  const [plan] = await db
    .insert(plans)
    .values({
      title: 'Scheduling Test Plan',
      category: 'popular',
      description: 'Plan for scheduling integration tests',
      price: '10',
      lessonsPerMonth: 1,
    })
    .returning()
  planIds.push(plan.id)

  const student = await createUser('student')
  await db
    .update(profiles)
    .set({ planId: plan.id })
    .where(eq(profiles.userId, student.id))
  const teacher = await createUser('teacher')
  const [teacherProfile] = await db
    .insert(teacherProfiles)
    .values({ userId: teacher.id, hourlyRate: '40.00' })
    .returning()
  const [subject] = await db
    .insert(subjects)
    .values({
      name: `Scheduling ${crypto.randomUUID()}`,
      slug: `scheduling-${crypto.randomUUID()}`,
    })
    .returning()
  subjectIds.push(subject.id)
  await db
    .insert(teacherSubjects)
    .values({ teacherId: teacher.id, subjectId: subject.id })
  const [availability] = await db
    .insert(availabilities)
    .values({
      teacherId: teacherProfile.id,
      dayOfWeek: tomorrow.getUTCDay(),
      startTime: '09:00',
      endTime: '11:00',
    })
    .returning()
  availabilityIds.push(availability.id)

  return { student, teacher, teacherProfile, subject, availability, plan }
}

function request(path: string, init?: RequestInit) {
  return app.handle(new Request(`${API}${path}`, init))
}

async function authorizedRequest(
  userId: string,
  path: string,
  init?: RequestInit
) {
  const token = await new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .sign(new TextEncoder().encode(env.JWT_SECRET_KEY))
  const headers = new Headers(init?.headers)
  headers.set('authorization', `Bearer ${token}`)
  return request(path, { ...init, headers })
}

function jsonBody(body: object): RequestInit {
  return {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }
}

afterAll(async () => {
  if (bookingIds.length) {
    await db.delete(bookings).where(inArray(bookings.id, bookingIds))
  }
  if (availabilityIds.length) {
    await db
      .delete(availabilities)
      .where(inArray(availabilities.id, availabilityIds))
  }
  if (userIds.length) await db.delete(users).where(inArray(users.id, userIds))
  if (subjectIds.length) {
    await db.delete(subjects).where(inArray(subjects.id, subjectIds))
  }
  if (planIds.length) await db.delete(plans).where(inArray(plans.id, planIds))
})

describe('Scheduling endpoints', () => {
  it('returns future, chronological 60-minute slots and validates date ranges', async () => {
    const { teacherProfile, availability } = await createFixtures()
    const response = await request(
      `/availabilities?teacherId=${teacherProfile.id}&startDate=${lessonDate}&endDate=${lessonDate}`
    )
    expect(response.status).toBe(200)
    const { data } = await response.json()
    expect(data).toHaveLength(2)
    expect(data[0]).toMatchObject({
      availabilityId: availability.id,
      teacherId: teacherProfile.id,
      startAt: `${lessonDate}T09:00:00.000Z`,
      endAt: `${lessonDate}T10:00:00.000Z`,
    })
    expect(data[0].startAt < data[1].startAt).toBe(true)

    const invalidRange = await request(
      `/availabilities?teacherId=${teacherProfile.id}&startDate=2025-02-30`
    )
    expect(invalidRange.status).toBe(400)
  })

  it('books an available slot, enforces plan limits, scopes listings, and frees canceled slots', async () => {
    const { student, teacher, teacherProfile, subject, availability, plan } =
      await createFixtures()
    const slotUrl = `/availabilities?teacherId=${teacherProfile.id}&startDate=${lessonDate}&endDate=${lessonDate}`
    const slotsResponse = await request(slotUrl)
    const { data: slots } = await slotsResponse.json()

    const payload = {
      teacherId: teacherProfile.id,
      availabilityId: availability.id,
      subjectId: subject.id,
      scheduledAt: slots[0].startAt,
    }
    const unauthenticated = await request('/bookings', jsonBody(payload))
    expect(unauthenticated.status).toBe(401)

    const createResponse = await authorizedRequest(
      student.id,
      '/bookings',
      jsonBody(payload)
    )
    expect(createResponse.status).toBe(201)
    const created = await createResponse.json()
    bookingIds.push(created.data.id)

    const remainingResponse = await request(slotUrl)
    const { data: remainingSlots } = await remainingResponse.json()
    expect(remainingSlots).toHaveLength(1)
    expect(remainingSlots[0].startAt).toBe(slots[1].startAt)

    const outsider = await createUser('student')
    await db
      .update(profiles)
      .set({ planId: plan.id })
      .where(eq(profiles.userId, outsider.id))
    const conflictResponse = await authorizedRequest(
      outsider.id,
      '/bookings',
      jsonBody(payload)
    )
    expect(conflictResponse.status).toBe(409)

    const limitedResponse = await authorizedRequest(
      student.id,
      '/bookings',
      jsonBody({ ...payload, scheduledAt: slots[1].startAt })
    )
    expect(limitedResponse.status).toBe(409)

    const listResponse = await authorizedRequest(student.id, '/bookings')
    const { data: listed, pagination } = await listResponse.json()
    expect(listed).toHaveLength(1)
    expect(pagination).toEqual({ hasMore: false, nextCursor: null })
    expect(listed[0]).toMatchObject({
      status: 'upcoming',
      bookingStatus: 'pending',
      subject: subject.name,
      teacher: {
        fullName: 'Teacher Scheduling Test',
        userId: teacher.id,
        profileId: teacherProfile.id,
      },
    })

    const privateBooking = await authorizedRequest(
      teacher.id,
      `/bookings/${created.data.id}`
    )
    expect(privateBooking.status).toBe(200)
    const forbiddenBooking = await authorizedRequest(
      outsider.id,
      `/bookings/${created.data.id}`
    )
    expect(forbiddenBooking.status).toBe(404)

    const forbiddenCancel = await authorizedRequest(
      outsider.id,
      `/bookings/${created.data.id}/cancel`,
      { method: 'PATCH' }
    )
    expect(forbiddenCancel.status).toBe(403)

    const cancelResponse = await authorizedRequest(
      student.id,
      `/bookings/${created.data.id}/cancel`,
      { method: 'PATCH' }
    )
    expect(cancelResponse.status).toBe(200)
    expect((await cancelResponse.json()).data.status).toBe('cancelled')

    const availableAgain = await request(slotUrl)
    const { data: freedSlots } = await availableAgain.json()
    expect(freedSlots).toHaveLength(2)

    const secondBookingResponse = await authorizedRequest(
      outsider.id,
      '/bookings',
      jsonBody({ ...payload, scheduledAt: freedSlots[0].startAt })
    )
    expect(secondBookingResponse.status).toBe(201)
    const secondBooking = await secondBookingResponse.json()
    bookingIds.push(secondBooking.data.id)

    const forbiddenConfirm = await authorizedRequest(
      outsider.id,
      `/bookings/${secondBooking.data.id}/confirm`,
      { method: 'PATCH' }
    )
    expect(forbiddenConfirm.status).toBe(403)

    const confirmResponse = await authorizedRequest(
      teacher.id,
      `/bookings/${secondBooking.data.id}/confirm`,
      { method: 'PATCH' }
    )
    expect(confirmResponse.status).toBe(200)
    expect((await confirmResponse.json()).data.bookingStatus).toBe('confirmed')

    const duplicateConfirm = await authorizedRequest(
      teacher.id,
      `/bookings/${secondBooking.data.id}/confirm`,
      { method: 'PATCH' }
    )
    expect(duplicateConfirm.status).toBe(409)
  })
})
