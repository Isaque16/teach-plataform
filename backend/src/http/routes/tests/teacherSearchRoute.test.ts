import { afterAll, describe, expect, it } from 'bun:test'
import { Elysia } from 'elysia'
import { inArray } from 'drizzle-orm'

import db from '@/db/connection'
import {
  availabilities,
  bookings,
  profiles,
  reviews,
  subjects,
  teacherProfiles,
  teacherSubjects,
  users,
} from '@/db/schema'
import subjectRoute from '@/http/routes/subjectRoute'
import teachersRoute from '@/http/routes/teachersRoute'

const API = 'http://localhost/api'
const app = new Elysia({ prefix: '/api' }).use(teachersRoute).use(subjectRoute)
const userIds: string[] = []
const subjectIds: string[] = []
const bookingIds: string[] = []
const availabilityIds: string[] = []

async function createTeacher(options: {
  rate: string
  rating: string
  subjectIds?: string[]
}) {
  const [user] = await db
    .insert(users)
    .values({
      email: `teacher-search-${crypto.randomUUID()}@example.test`,
      role: 'teacher',
    })
    .returning()
  userIds.push(user.id)

  const [profile] = await db
    .insert(profiles)
    .values({
      userId: user.id,
      firstName: 'Search',
      lastName: `Teacher ${userIds.length}`,
      country: null,
    })
    .returning()

  const [teacher] = await db
    .insert(teacherProfiles)
    .values({
      userId: user.id,
      hourlyRate: options.rate,
      averageRating: options.rating,
    })
    .returning()

  if (options.subjectIds?.length) {
    await db.insert(teacherSubjects).values(
      options.subjectIds.map((subjectId) => ({
        teacherId: user.id,
        subjectId,
      }))
    )
  }

  return { user, profile, teacher }
}

function get(path: string) {
  return app.handle(new Request(`${API}${path}`))
}

async function createSubject(name: string) {
  const [subject] = await db
    .insert(subjects)
    .values({
      name: `${name} ${crypto.randomUUID()}`,
      slug: `${name.toLowerCase()}-${crypto.randomUUID()}`,
    })
    .returning()
  subjectIds.push(subject.id)
  return subject
}

afterAll(async () => {
  if (bookingIds.length) {
    await db.delete(reviews).where(inArray(reviews.bookingId, bookingIds))
    await db.delete(bookings).where(inArray(bookings.id, bookingIds))
  }
  if (availabilityIds.length) {
    await db
      .delete(availabilities)
      .where(inArray(availabilities.id, availabilityIds))
  }
  if (userIds.length) {
    await db.delete(users).where(inArray(users.id, userIds))
  }
  if (subjectIds.length) {
    await db.delete(subjects).where(inArray(subjects.id, subjectIds))
  }
})

describe('Teacher search endpoints', () => {
  it('filters by subject, price, and minimum rating and returns cursor pages', async () => {
    const subject = await createSubject('Search')
    const otherSubject = await createSubject('Other')
    const matchingTeachers = await Promise.all(
      Array.from({ length: 3 }, () =>
        createTeacher({
          rate: '45.00',
          rating: '4.80',
          subjectIds: [subject.id],
        })
      )
    )
    await createTeacher({
      rate: '30.00',
      rating: '3.50',
      subjectIds: [subject.id],
    })
    await createTeacher({
      rate: '30.00',
      rating: '4.90',
      subjectIds: [otherSubject.id],
    })
    await createTeacher({
      rate: '120.00',
      rating: '5.00',
      subjectIds: [subject.id],
    })

    const query = `?subject=${subject.slug}&maxPrice=50&minRating=4&limit=2`
    const firstResponse = await get(`/teachers${query}`)
    expect(firstResponse.status).toBe(200)
    const firstPage = await firstResponse.json()

    expect(firstPage.data).toHaveLength(2)
    expect(firstPage.meta.hasNextPage).toBe(true)
    expect(firstPage.meta.nextCursor).toBe(firstPage.data[1].id)
    expect(firstPage.data[0]).toMatchObject({
      name: expect.stringContaining('Search Teacher'),
      rating: 4.8,
      reviewCount: 0,
      subjects: [
        expect.objectContaining({ id: subject.id, slug: subject.slug }),
      ],
    })

    const nextResponse = await get(
      `/teachers${query}&cursor=${encodeURIComponent(firstPage.meta.nextCursor)}`
    )
    const nextPage = await nextResponse.json()
    expect(nextPage.data).toHaveLength(1)
    expect(nextPage.meta.hasNextPage).toBe(false)
    expect(nextPage.meta.nextCursor).toBeNull()

    const returnedIds = [...firstPage.data, ...nextPage.data].map(
      (teacher) => teacher.id
    )
    expect(new Set(returnedIds).size).toBe(3)
    expect(returnedIds).toEqual(
      matchingTeachers.map(({ teacher }) => teacher.id).sort()
    )
  })

  it('returns an empty page for an unknown subject and validates filters', async () => {
    const unknownSubject = await get('/teachers?subject=missing-subject')
    expect(await unknownSubject.json()).toMatchObject({
      data: [],
      meta: { hasNextPage: false, nextCursor: null },
    })

    expect((await get('/teachers?minRating=6')).status).toBe(422)
    expect((await get('/teachers?maxPrice=-1')).status).toBe(422)
    expect((await get('/teachers?limit=0')).status).toBe(422)
    expect((await get('/teachers')).status).toBe(200)
  })

  it('lists subjects with teacher counts, popularity ordering, and cache headers', async () => {
    const popular = await createSubject('Popular')
    const lessPopular = await createSubject('Less-popular')
    await createTeacher({
      rate: '40.00',
      rating: '4.50',
      subjectIds: [popular.id],
    })
    await createTeacher({
      rate: '50.00',
      rating: '4.00',
      subjectIds: [popular.id],
    })
    await createTeacher({
      rate: '60.00',
      rating: '4.00',
      subjectIds: [lessPopular.id],
    })

    const response = await get('/subjects')
    expect(response.headers.get('cache-control')).toBe('public, max-age=3600')
    const data = await response.json()
    const popularResult = data.find(
      (subject: { id: string }) => subject.id === popular.id
    )
    const lessPopularResult = data.find(
      (subject: { id: string }) => subject.id === lessPopular.id
    )
    expect(popularResult.teacherCount).toBe(2)
    expect(lessPopularResult.teacherCount).toBe(1)
    expect(data.indexOf(popularResult)).toBeLessThan(
      data.indexOf(lessPopularResult)
    )
  })

  it('returns teacher details with reviews, subjects, availabilities, and stats', async () => {
    const subject = await createSubject('Detail')
    const { user, teacher } = await createTeacher({
      rate: '70.00',
      rating: '4.75',
      subjectIds: [subject.id],
    })
    const [student] = await db
      .insert(users)
      .values({
        email: `reviewer-${crypto.randomUUID()}@example.test`,
        role: 'student',
      })
      .returning()
    userIds.push(student.id)
    await db.insert(profiles).values({
      userId: student.id,
      firstName: 'Review',
      lastName: 'Student',
      country: null,
    })
    const [booking] = await db
      .insert(bookings)
      .values({
        studentId: student.id,
        teacherId: user.id,
        subjectId: subject.id,
        startAt: new Date('2026-10-15T14:00:00Z'),
        endAt: new Date('2026-10-15T15:00:00Z'),
        status: 'completed',
      })
      .returning()
    bookingIds.push(booking.id)
    await db.insert(reviews).values({
      bookingId: booking.id,
      studentId: student.id,
      teacherId: user.id,
      reviewerId: student.id,
      targetUserId: user.id,
      rating: 5,
      comment: 'Excellent lesson',
    })
    const [availability] = await db
      .insert(availabilities)
      .values({
        teacherId: teacher.id,
        dayOfWeek: 2,
        startTime: '10:00',
        endTime: '11:00',
      })
      .returning()
    availabilityIds.push(availability.id)

    const response = await get(`/teachers/${teacher.id}`)
    expect(response.status).toBe(200)
    const data = await response.json()
    expect(data.id).toBe(teacher.id)
    expect(data.name).toContain('Search Teacher')
    expect(data.rating).toBe(4.75)
    expect(data.reviewCount).toBe(1)
    expect(data.subjects[0]).toMatchObject({
      id: subject.id,
      slug: subject.slug,
    })
    expect(data.reviews).toHaveLength(1)
    expect(data.reviews[0]).toMatchObject({
      rating: 5,
      comment: 'Excellent lesson',
      student: { firstName: 'Review', lastName: 'Student' },
    })
    expect(data.availabilities).toHaveLength(1)
    expect(data.availabilities[0].id).toBe(availability.id)
  })
})
