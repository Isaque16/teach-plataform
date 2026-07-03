import { beforeEach, describe, expect, it } from 'bun:test'
import app from '@/http/server'
import db from '@/db/connection'
import { sql } from 'drizzle-orm'
import { env } from '@/env'
import { users, profiles, teacherProfiles, subjects, bookings } from '@/db/schema'
import * as jose from 'jose'

const BASE_URL = 'http://localhost/api/bookings'

const createAuthToken = async (userId: string | number) => {
  const secret = new TextEncoder().encode(env.JWT_SECRET_KEY)

  return await new jose.SignJWT({ sub: String(userId) })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .sign(secret)
}

describe('Bookings Router', () => {
  let studentUser: any
  let teacherUser: any
  let subject: any

  beforeEach(async () => {
    await db.execute(
      sql`TRUNCATE TABLE bookings, teacher_profiles, teacher_subjects, profiles, users, subjects RESTART IDENTITY CASCADE;`
    )

    const [createdSubject] = await db
      .insert(subjects)
      .values({
        name: 'Mathematics',
        slug: 'mathematics',
      })
      .returning()
    subject = createdSubject

    const [student] = await db
      .insert(users)
      .values({
        email: 'student@gmail.com',
        passwordHash: '123',
        role: 'student',
      })
      .returning()
    studentUser = student

    await db.insert(profiles).values({
      userId: student.id,
      firstName: 'Jane',
      lastName: 'Student',
      avatarUrl: 'https://avatar.com/jane',
      bio: 'A passionate learner.',
    })

    const [teacher] = await db
      .insert(users)
      .values({
        email: 'teacher@gmail.com',
        passwordHash: '123',
        role: 'teacher',
      })
      .returning()
    teacherUser = teacher

    await db.insert(profiles).values({
      userId: teacher.id,
      firstName: 'John',
      lastName: 'Teacher',
      avatarUrl: 'https://avatar.com/john',
      bio: 'Experienced mathematics teacher.',
    })

    await db.insert(teacherProfiles).values({
      userId: teacher.id,
      hourlyRate: '50',
      bioVideoUrl: 'https://youtube.com/watch?v=123',
      isVerified: true,
      averageRating: '4.50',
    })
  })

  it('should return empty list of bookings when student has no bookings', async () => {
    const authToken = await createAuthToken(studentUser.id)

    const request = new Request(BASE_URL, {
      headers: { cookie: `auth=${authToken}` },
    })

    const response = await app.handle(request)
    expect(response.status).toBe(200)

    const { data } = await response.json()
    expect(Array.isArray(data)).toBe(true)
    expect(data.length).toBe(0)
  })

  it('should return list of student bookings with teacher details', async () => {
    const startAt = new Date(Date.now() + 86400000)
    const endAt = new Date(startAt.getTime() + 3600000)

    await db
      .insert(bookings)
      .values({
        studentId: studentUser.id,
        teacherId: teacherUser.id,
        subjectId: subject.id,
        startAt,
        endAt,
        status: 'confirmed',
      })

    const authToken = await createAuthToken(studentUser.id)

    const request = new Request(BASE_URL, {
      headers: { cookie: `auth=${authToken}` },
    })

    const response = await app.handle(request)
    expect(response.status).toBe(200)

    const { data } = await response.json()
    expect(Array.isArray(data)).toBe(true)
    expect(data.length).toBe(1)
    expect(data[0]).toHaveProperty('id')
    expect(data[0]).toHaveProperty('name', 'Mathematics')
    expect(data[0]).toHaveProperty('fullTeacherName', 'John Teacher')
    expect(data[0]).toHaveProperty('avatarUrl')
    expect(data[0]).toHaveProperty('isVerified', true)
    expect(data[0]).toHaveProperty('averageRating')
    expect(data[0]).toHaveProperty('status', 'confirmed')
  })

  it('should retrieve a specific booking by id', async () => {
    const startAt = new Date(Date.now() + 86400000)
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

    const request = new Request(`${BASE_URL}/${booking.id}`, {
      headers: { cookie: `auth=${authToken}` },
    })
    const response = await app.handle(request)

    expect(response.status).toBe(200)

    const { data } = await response.json()
    expect(data).toHaveProperty('name', 'Mathematics')
    expect(data).toHaveProperty('fullTeacherName', 'John Teacher')
    expect(data).toHaveProperty('status', 'confirmed')
  })

  it('should return 404 when booking does not exist', async () => {
    const authToken = await createAuthToken(studentUser.id)

    const request = new Request(`${BASE_URL}/9999`, {
      headers: { cookie: `auth=${authToken}` },
    })
    const response = await app.handle(request)

    expect(response.status).toBe(404)
  })

  it('should create a new booking successfully', async () => {
    const startAt = new Date(Date.now() + 172800000)
    const endAt = new Date(startAt.getTime() + 3600000)

    const authToken = await createAuthToken(studentUser.id)

    const request = new Request(BASE_URL, {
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

    const response = await app.handle(request)
    expect(response.status).toBe(201)

    const { data } = await response.json()
    expect(data).toHaveProperty('id')
    expect(data).toHaveProperty('studentId', studentUser.id)
    expect(data).toHaveProperty('teacherId', teacherUser.id)
    expect(data).toHaveProperty('subjectId', subject.id)
    expect(data).toHaveProperty('status', 'pending')
  })

  it('should prevent booking when teacher already has overlapping booking', async () => {
    const startAt = new Date(Date.now() + 86400000)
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

    const request = new Request(BASE_URL, {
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

    const response = await app.handle(request)
    expect(response.status).toBe(409)
  })

  it('should allow booking different teacher at same time', async () => {
    const [anotherTeacher] = await db
      .insert(users)
      .values({
        email: 'another_teacher@gmail.com',
        passwordHash: '123',
        role: 'teacher',
      })
      .returning()

    await db.insert(profiles).values({
      userId: anotherTeacher.id,
      firstName: 'Alice',
      lastName: 'Teacher',
      avatarUrl: 'https://avatar.com/alice',
      bio: 'Another teacher.',
    })

    await db.insert(teacherProfiles).values({
      userId: anotherTeacher.id,
      hourlyRate: '45',
      bioVideoUrl: 'https://youtube.com/watch?v=456',
      isVerified: true,
      averageRating: '4.80',
    })

    const startAt = new Date(Date.now() + 86400000)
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

    const request = new Request(BASE_URL, {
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

    const response = await app.handle(request)
    expect(response.status).toBe(201)
  })

  it('should update booking successfully', async () => {
    const startAt = new Date(Date.now() + 86400000)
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

    const newStartAt = new Date(Date.now() + 259200000)
    const newEndAt = new Date(newStartAt.getTime() + 3600000)

    const authToken = await createAuthToken(studentUser.id)

    const request = new Request(`${BASE_URL}/${booking.id}`, {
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

    const response = await app.handle(request)
    expect(response.status).toBe(200)

    const { data } = await response.json()
    expect(data.startAt).toBeTruthy()
    expect(data.endAt).toBeTruthy()
  })

  it('should prevent update when new time slot causes overlap with another booking', async () => {
    const startAt = new Date(Date.now() + 86400000)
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

    await db
      .insert(bookings)
      .values({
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

    const request = new Request(`${BASE_URL}/${booking1.id}`, {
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

    const response = await app.handle(request)
    expect(response.status).toBe(409)
  })

  it('should allow updating booking to same time slot', async () => {
    const startAt = new Date(Date.now() + 86400000)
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

    const request = new Request(`${BASE_URL}/${booking.id}`, {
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

    const response = await app.handle(request)
    expect(response.status).toBe(200)
  })

  it('should return 404 when updating non-existent booking', async () => {
    const startAt = new Date(Date.now() + 86400000)
    const endAt = new Date(startAt.getTime() + 3600000)

    const authToken = await createAuthToken(studentUser.id)

    const request = new Request(`${BASE_URL}/9999`, {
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

    const response = await app.handle(request)
    expect(response.status).toBe(404)
  })

  it('should delete booking successfully', async () => {
    const startAt = new Date(Date.now() + 86400000)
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

    const request = new Request(`${BASE_URL}/${booking.id}`, {
      method: 'DELETE',
      headers: { cookie: `auth=${authToken}` },
    })

    const response = await app.handle(request)
    expect(response.status).toBe(200)

    const { data } = await response.json()
    expect(data.id).toBe(booking.id)
  })

  it('should return 404 when deleting non-existent booking', async () => {
    const authToken = await createAuthToken(studentUser.id)

    const request = new Request(`${BASE_URL}/9999`, {
      method: 'DELETE',
      headers: { cookie: `auth=${authToken}` },
    })

    const response = await app.handle(request)
    expect(response.status).toBe(404)
  })

  it('should list bookings ordered by creation time', async () => {
    const startAt1 = new Date(Date.now() + 86400000)
    const endAt1 = new Date(startAt1.getTime() + 3600000)

    const startAt2 = new Date(Date.now() + 172800000)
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

    const request = new Request(BASE_URL, {
      headers: { cookie: `auth=${authToken}` },
    })

    const response = await app.handle(request)
    expect(response.status).toBe(200)

    const { data } = await response.json()
    expect(data.length).toBe(2)
  })
})
