import { afterAll, describe, expect, it } from 'bun:test'
import { Elysia } from 'elysia'
import { eq, inArray } from 'drizzle-orm'
import { SignJWT } from 'jose'

import db from '@/db/connection'
import {
  bookings,
  profiles,
  reviews,
  subjects,
  teacherProfiles,
  users,
} from '@/db/schema'
import { env } from '@/env'
import reviewRoute from '@/http/routes/reviewRoute'
import bookingsRoute from '@/http/routes/bookingsRoute'

const API = 'http://localhost/api'
const app = new Elysia({ prefix: '/api' }).use(reviewRoute).use(bookingsRoute)
const userIds: string[] = []
const subjectIds: string[] = []
const bookingIds: string[] = []

async function createUser(role: 'student' | 'teacher', firstName: string) {
  const [user] = await db
    .insert(users)
    .values({
      email: `review-${role}-${crypto.randomUUID()}@example.test`,
      role,
    })
    .returning()
  userIds.push(user.id)
  await db.insert(profiles).values({
    userId: user.id,
    firstName,
    lastName: 'Review Test',
    timezone: 'UTC',
  })
  return user
}

async function createCompletedBooking(
  studentId: string,
  teacherId: string,
  subjectId: string
) {
  const endAt = new Date(Date.now() - 60 * 60 * 1000)
  const startAt = new Date(endAt.getTime() - 60 * 60 * 1000)
  const [booking] = await db
    .insert(bookings)
    .values({
      studentId,
      teacherId,
      subjectId,
      startAt,
      endAt,
      status: 'completed',
    })
    .returning()
  bookingIds.push(booking.id)
  return booking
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

function postBody(body: object): RequestInit {
  return {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }
}

afterAll(async () => {
  if (bookingIds.length) {
    await db.delete(reviews).where(inArray(reviews.bookingId, bookingIds))
    await db.delete(bookings).where(inArray(bookings.id, bookingIds))
  }
  if (subjectIds.length) {
    await db.delete(subjects).where(inArray(subjects.id, subjectIds))
  }
  if (userIds.length) await db.delete(users).where(inArray(users.id, userIds))
})

describe('Reviews endpoints', () => {
  it('creates one review per completed lesson, lists reviewer and booking details, and updates teacher rating', async () => {
    const student = await createUser('student', 'Student')
    const teacher = await createUser('teacher', 'Teacher')
    const [teacherProfile] = await db
      .insert(teacherProfiles)
      .values({ userId: teacher.id, hourlyRate: '50.00' })
      .returning()
    const [subject] = await db
      .insert(subjects)
      .values({
        name: `Review ${crypto.randomUUID()}`,
        slug: `review-${crypto.randomUUID()}`,
      })
      .returning()
    subjectIds.push(subject.id)

    const firstBooking = await createCompletedBooking(
      student.id,
      teacher.id,
      subject.id
    )
    const secondBooking = await createCompletedBooking(
      student.id,
      teacher.id,
      subject.id
    )
    const thirdBooking = await createCompletedBooking(
      student.id,
      teacher.id,
      subject.id
    )

    const body = {
      targetUserId: teacher.id,
      bookingId: firstBooking.id,
      rating: 5,
      comment: 'Great lesson',
    }
    expect((await request('/reviews', postBody(body))).status).toBe(401)

    const invalidTarget = await authorizedRequest(
      student.id,
      '/reviews',
      postBody({ ...body, targetUserId: student.id })
    )
    expect(invalidTarget.status).toBe(403)

    const pendingBooking = await db
      .insert(bookings)
      .values({
        studentId: student.id,
        teacherId: teacher.id,
        subjectId: subject.id,
        startAt: new Date(Date.now() - 60 * 60 * 1000),
        endAt: new Date(Date.now() + 1),
        status: 'confirmed',
      })
      .returning()
    bookingIds.push(pendingBooking[0].id)
    const notCompleted = await authorizedRequest(
      student.id,
      '/reviews',
      postBody({ ...body, bookingId: pendingBooking[0].id })
    )
    expect(notCompleted.status).toBe(409)

    const firstResponse = await authorizedRequest(
      student.id,
      '/reviews',
      postBody(body)
    )
    expect(firstResponse.status).toBe(201)
    expect((await firstResponse.json()).data).toMatchObject({
      rating: 5,
      comment: 'Great lesson',
      reviewer: { userId: student.id, fullName: 'Student Review Test' },
      booking: { id: firstBooking.id, subject: subject.name },
    })

    const studentBookings = await authorizedRequest(student.id, '/bookings')
    const studentBookingData = await studentBookings.json()
    expect(
      studentBookingData.data.find(
        (booking: { id: string }) => booking.id === firstBooking.id
      ).reviewedByCurrentUser
    ).toBe(true)
    expect(
      studentBookingData.data.find(
        (booking: { id: string }) => booking.id === secondBooking.id
      ).reviewedByCurrentUser
    ).toBe(false)

    const duplicate = await authorizedRequest(
      student.id,
      '/reviews',
      postBody(body)
    )
    expect(duplicate.status).toBe(409)

    const secondReviewBody = postBody({
      targetUserId: teacher.id,
      bookingId: secondBooking.id,
      rating: 3,
    })
    const concurrentResponses = await Promise.all([
      authorizedRequest(student.id, '/reviews', secondReviewBody),
      authorizedRequest(student.id, '/reviews', secondReviewBody),
    ])
    expect(
      concurrentResponses.map((response) => response.status).sort()
    ).toEqual([201, 409])
    const [updatedTeacher] = await db
      .select({ averageRating: teacherProfiles.averageRating })
      .from(teacherProfiles)
      .where(eq(teacherProfiles.id, teacherProfile.id))
    expect(updatedTeacher.averageRating).toBe('4.00')

    const teacherReview = await authorizedRequest(
      teacher.id,
      '/reviews',
      postBody({
        targetUserId: student.id,
        bookingId: thirdBooking.id,
        rating: 4,
      })
    )
    expect(teacherReview.status).toBe(201)
    const [ratingAfterStudentReview] = await db
      .select({ averageRating: teacherProfiles.averageRating })
      .from(teacherProfiles)
      .where(eq(teacherProfiles.id, teacherProfile.id))
    expect(ratingAfterStudentReview.averageRating).toBe('4.00')

    const firstPage = await request(
      `/reviews?targetUserId=${teacher.id}&limit=1`
    )
    expect(firstPage.status).toBe(200)
    const pageData = await firstPage.json()
    expect(pageData.data).toHaveLength(1)
    expect(pageData.pagination.hasMore).toBe(true)

    const secondPage = await request(
      `/reviews?targetUserId=${teacher.id}&limit=1&cursor=${pageData.pagination.nextCursor}`
    )
    const secondPageData = await secondPage.json()
    expect(secondPageData.data).toHaveLength(1)
    expect(secondPageData.pagination.hasMore).toBe(false)

    const studentReviews = await request(`/reviews?targetUserId=${student.id}`)
    expect((await studentReviews.json()).data[0]).toMatchObject({
      rating: 4,
      reviewer: { userId: teacher.id, fullName: 'Teacher Review Test' },
    })

    const invalidRating = await authorizedRequest(
      student.id,
      '/reviews',
      postBody({
        targetUserId: teacher.id,
        bookingId: thirdBooking.id,
        rating: 6,
      })
    )
    expect(invalidRating.status).toBe(422)
  })
})
