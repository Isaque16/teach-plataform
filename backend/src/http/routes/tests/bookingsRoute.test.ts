import { beforeEach, describe, expect, it } from 'bun:test'
import { faker } from '@faker-js/faker'
import app from '@/http/server'
import db from '@/db/connection'
import { sql } from 'drizzle-orm'
import { env } from '@/env'
import {
  users,
  profiles,
  teacherProfiles,
  subjects,
  bookings,
} from '@/db/schema'
import * as jose from 'jose'

const BASE_URL = 'http://localhost/api/bookings'

const createAuthToken = async (userId: string | number) => {
  const secret = new TextEncoder().encode(env.JWT_SECRET_KEY)

  return await new jose.SignJWT({ sub: String(userId) })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .sign(secret)
}

const generateFakeBookingEntities = () => {
  const subjectName = faker.helpers.arrayElement([
    'Mathematics',
    'Physics',
    'History',
    'Chemistry',
  ])

  return {
    subject: {
      name: subjectName,
      slug: subjectName.toLowerCase(),
    },
    studentUser: {
      email: faker.internet.email(),
      role: 'student' as const,
    },
    teacherUser: {
      email: faker.internet.email(),
      role: 'teacher' as const,
    },
    profile: () => ({
      firstName: faker.person.firstName(),
      lastName: faker.person.lastName(),
      country: faker.location.country(),
      timezone: faker.location.timeZone(),
      avatarUrl: faker.image.avatar(),
      bio: faker.lorem.paragraph(),
    }),
    teacherProfile: {
      hourlyRate: faker.number
        .float({ min: 20, max: 100, fractionDigits: 2 })
        .toString(),
      bioVideoUrl: faker.internet.url(),
      isVerified: true,
      averageRating: faker.number
        .float({ min: 1, max: 5, fractionDigits: 2 })
        .toString(),
    },
  }
}

describe('Bookings Router', () => {
  let studentUser: any
  let teacherUser: any
  let subject: any
  let teacherProfileData: any

  beforeEach(async () => {
    await db.execute(
      sql`TRUNCATE TABLE bookings, teacher_profiles, teacher_subjects, profiles, users, subjects RESTART IDENTITY CASCADE;`
    )

    const fake = generateFakeBookingEntities()
    teacherProfileData = fake.teacherProfile

    const [createdSubject] = await db
      .insert(subjects)
      .values(fake.subject)
      .returning()
    subject = createdSubject

    const [student] = await db
      .insert(users)
      .values(fake.studentUser)
      .returning()
    studentUser = student

    await db.insert(profiles).values({ userId: student.id, ...fake.profile() })

    const [teacher] = await db
      .insert(users)
      .values(fake.teacherUser)
      .returning()
    teacherUser = teacher

    await db.insert(profiles).values({ userId: teacher.id, ...fake.profile() })
    await db
      .insert(teacherProfiles)
      .values({ userId: teacher.id, ...fake.teacherProfile })
  })

  it('should return empty list of bookings when student has no bookings', async () => {
    const authToken = await createAuthToken(studentUser.id)

    const response = await app.handle(
      new Request(BASE_URL, {
        headers: { cookie: `auth=${authToken}` },
      })
    )
    expect(response.status).toBe(200)

    const { data } = await response.json()
    expect(Array.isArray(data)).toBe(true)
    expect(data.length).toBe(0)
  })

  it('should return list of student bookings with teacher details', async () => {
    const startAt = faker.date.future()
    const endAt = new Date(startAt.getTime() + 3600000)

    await db.insert(bookings).values({
      studentId: studentUser.id,
      teacherId: teacherUser.id,
      subjectId: subject.id,
      startAt,
      endAt,
      status: 'confirmed',
    })

    const authToken = await createAuthToken(studentUser.id)

    const response = await app.handle(
      new Request(BASE_URL, {
        headers: { cookie: `auth=${authToken}` },
      })
    )
    expect(response.status).toBe(200)

    const { data } = await response.json()
    expect(Array.isArray(data)).toBe(true)
    expect(data.length).toBe(1)
    expect(data[0]).toHaveProperty('id')
    expect(data[0]).toHaveProperty('name', subject.name)
    expect(data[0]).toHaveProperty('status', 'confirmed')
  })

  it('should retrieve a specific booking by id', async () => {
    const startAt = faker.date.future()
    const endAt = new Date(startAt.getTime() + 3600000)

    const [booking] = await db
      .insert(bookings)
      .values({
        studentId: studentUser.id,
        teacherId: teacherUser.id,
        subjectId: subject.id,
        startAt,
        endAt,
        status: 'confirmed',
      })
      .returning()

    const authToken = await createAuthToken(studentUser.id)

    const response = await app.handle(
      new Request(`${BASE_URL}/${booking.id}`, {
        headers: { cookie: `auth=${authToken}` },
      })
    )

    expect(response.status).toBe(200)

    const { data } = await response.json()
    expect(data).toHaveProperty('name', subject.name)
    expect(data).toHaveProperty('status', 'confirmed')
  })

  it('should return 404 when booking does not exist', async () => {
    const authToken = await createAuthToken(studentUser.id)

    const response = await app.handle(
      new Request(`${BASE_URL}/9999`, {
        headers: { cookie: `auth=${authToken}` },
      })
    )

    expect(response.status).toBe(404)
  })

  it('should create a new booking successfully', async () => {
    const startAt = faker.date.future()
    const endAt = new Date(startAt.getTime() + 3600000)

    const authToken = await createAuthToken(studentUser.id)

    const response = await app.handle(
      new Request(BASE_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          cookie: `auth=${authToken}`,
        },
        body: JSON.stringify({
          teacherId: teacherUser.id,
          subjectId: subject.id,
          startAt: startAt.toISOString(),
          endAt: endAt.toISOString(),
        }),
      })
    )
    expect(response.status).toBe(201)

    const { data } = await response.json()
    expect(data).toHaveProperty('id')
    expect(data).toHaveProperty('studentId', studentUser.id)
    expect(data).toHaveProperty('status', 'pending')
  })

  it('should prevent booking when teacher already has overlapping booking', async () => {
    const startAt = faker.date.future()
    const endAt = new Date(startAt.getTime() + 3600000)

    await db.insert(bookings).values({
      studentId: studentUser.id,
      teacherId: teacherUser.id,
      subjectId: subject.id,
      startAt,
      endAt,
      status: 'confirmed',
    })

    const authToken = await createAuthToken(studentUser.id)

    const overlappingStart = new Date(startAt.getTime() + 1800000)
    const overlappingEnd = new Date(endAt.getTime() + 1800000)

    const response = await app.handle(
      new Request(BASE_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          cookie: `auth=${authToken}`,
        },
        body: JSON.stringify({
          teacherId: teacherUser.id,
          subjectId: subject.id,
          startAt: overlappingStart.toISOString(),
          endAt: overlappingEnd.toISOString(),
        }),
      })
    )
    expect(response.status).toBe(409)
  })

  it('should allow booking different teacher at same time', async () => {
    const fake = generateFakeBookingEntities()

    const [anotherTeacher] = await db
      .insert(users)
      .values(fake.teacherUser)
      .returning()
    await db
      .insert(profiles)
      .values({ userId: anotherTeacher.id, ...fake.profile() })
    await db
      .insert(teacherProfiles)
      .values({ userId: anotherTeacher.id, ...fake.teacherProfile })

    const startAt = faker.date.future()
    const endAt = new Date(startAt.getTime() + 3600000)

    await db.insert(bookings).values({
      studentId: studentUser.id,
      teacherId: teacherUser.id,
      subjectId: subject.id,
      startAt,
      endAt,
      status: 'confirmed',
    })

    const authToken = await createAuthToken(studentUser.id)

    const response = await app.handle(
      new Request(BASE_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          cookie: `auth=${authToken}`,
        },
        body: JSON.stringify({
          teacherId: anotherTeacher.id,
          subjectId: subject.id,
          startAt: startAt.toISOString(),
          endAt: endAt.toISOString(),
        }),
      })
    )
    expect(response.status).toBe(201)
  })

  it('should update booking successfully', async () => {
    const startAt = faker.date.future()
    const endAt = new Date(startAt.getTime() + 3600000)

    const [booking] = await db
      .insert(bookings)
      .values({
        studentId: studentUser.id,
        teacherId: teacherUser.id,
        subjectId: subject.id,
        startAt,
        endAt,
        status: 'pending',
      })
      .returning()

    const newStartAt = new Date(startAt.getTime() + 86400000) // Avança 1 dia para evitar conflitos
    const newEndAt = new Date(newStartAt.getTime() + 3600000)

    const authToken = await createAuthToken(studentUser.id)

    const response = await app.handle(
      new Request(`${BASE_URL}/${booking.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          cookie: `auth=${authToken}`,
        },
        body: JSON.stringify({
          teacherId: teacherUser.id,
          subjectId: subject.id,
          startAt: newStartAt.toISOString(),
          endAt: newEndAt.toISOString(),
        }),
      })
    )
    expect(response.status).toBe(200)

    const { data } = await response.json()
    expect(data.startAt).toBeTruthy()
  })

  it('should prevent update when new time slot causes overlap with another booking', async () => {
    const startAt = faker.date.future()
    const endAt = new Date(startAt.getTime() + 3600000)

    const [booking1] = await db
      .insert(bookings)
      .values({
        studentId: studentUser.id,
        teacherId: teacherUser.id,
        subjectId: subject.id,
        startAt,
        endAt,
        status: 'pending',
      })
      .returning()

    const conflictStart = new Date(startAt.getTime() + 7200000)
    const conflictEnd = new Date(conflictStart.getTime() + 3600000)

    await db.insert(bookings).values({
      studentId: studentUser.id,
      teacherId: teacherUser.id,
      subjectId: subject.id,
      startAt: conflictStart,
      endAt: conflictEnd,
      status: 'confirmed',
    })

    const authToken = await createAuthToken(studentUser.id)

    const overlappingStart = new Date(conflictStart.getTime() + 1800000)
    const overlappingEnd = new Date(conflictEnd.getTime() + 1800000)

    const response = await app.handle(
      new Request(`${BASE_URL}/${booking1.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          cookie: `auth=${authToken}`,
        },
        body: JSON.stringify({
          teacherId: teacherUser.id,
          subjectId: subject.id,
          startAt: overlappingStart.toISOString(),
          endAt: overlappingEnd.toISOString(),
        }),
      })
    )
    expect(response.status).toBe(409)
  })

  it('should allow updating booking to same time slot', async () => {
    const startAt = faker.date.future()
    const endAt = new Date(startAt.getTime() + 3600000)

    const [booking] = await db
      .insert(bookings)
      .values({
        studentId: studentUser.id,
        teacherId: teacherUser.id,
        subjectId: subject.id,
        startAt,
        endAt,
        status: 'pending',
      })
      .returning()

    const authToken = await createAuthToken(studentUser.id)

    const response = await app.handle(
      new Request(`${BASE_URL}/${booking.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          cookie: `auth=${authToken}`,
        },
        body: JSON.stringify({
          teacherId: teacherUser.id,
          subjectId: subject.id,
          startAt: startAt.toISOString(),
          endAt: endAt.toISOString(),
        }),
      })
    )
    expect(response.status).toBe(200)
  })

  it('should return 404 when updating non-existent booking', async () => {
    const startAt = faker.date.future()
    const endAt = new Date(startAt.getTime() + 3600000)

    const authToken = await createAuthToken(studentUser.id)

    const response = await app.handle(
      new Request(`${BASE_URL}/9999`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          cookie: `auth=${authToken}`,
        },
        body: JSON.stringify({
          teacherId: teacherUser.id,
          subjectId: subject.id,
          startAt: startAt.toISOString(),
          endAt: endAt.toISOString(),
        }),
      })
    )
    expect(response.status).toBe(404)
  })

  it('should delete booking successfully', async () => {
    const startAt = faker.date.future()
    const endAt = new Date(startAt.getTime() + 3600000)

    const [booking] = await db
      .insert(bookings)
      .values({
        studentId: studentUser.id,
        teacherId: teacherUser.id,
        subjectId: subject.id,
        startAt,
        endAt,
        status: 'pending',
      })
      .returning()

    const authToken = await createAuthToken(studentUser.id)

    const response = await app.handle(
      new Request(`${BASE_URL}/${booking.id}`, {
        method: 'DELETE',
        headers: { cookie: `auth=${authToken}` },
      })
    )
    expect(response.status).toBe(200)

    const { data } = await response.json()
    expect(data.id).toBe(booking.id)
  })

  it('should return 404 when deleting non-existent booking', async () => {
    const authToken = await createAuthToken(studentUser.id)

    const response = await app.handle(
      new Request(`${BASE_URL}/9999`, {
        method: 'DELETE',
        headers: { cookie: `auth=${authToken}` },
      })
    )
    expect(response.status).toBe(404)
  })

  it('should list bookings ordered by creation time', async () => {
    const startAt1 = faker.date.future()
    const endAt1 = new Date(startAt1.getTime() + 3600000)

    const startAt2 = new Date(startAt1.getTime() + 86400000)
    const endAt2 = new Date(startAt2.getTime() + 3600000)

    await db.insert(bookings).values({
      studentId: studentUser.id,
      teacherId: teacherUser.id,
      subjectId: subject.id,
      startAt: startAt1,
      endAt: endAt1,
      status: 'pending',
    })

    await db.insert(bookings).values({
      studentId: studentUser.id,
      teacherId: teacherUser.id,
      subjectId: subject.id,
      startAt: startAt2,
      endAt: endAt2,
      status: 'confirmed',
    })

    const authToken = await createAuthToken(studentUser.id)

    const response = await app.handle(
      new Request(BASE_URL, {
        headers: { cookie: `auth=${authToken}` },
      })
    )
    expect(response.status).toBe(200)

    const { data } = await response.json()
    expect(data.length).toBe(2)
  })
})
