import { beforeAll, beforeEach, describe, expect, it } from 'bun:test'
import app from '@/http/server'
import db from '@/db/connection'
import { sql } from 'drizzle-orm'
import { availabilities, users, profiles, teacherProfiles } from '@/db/schema'

const BASE_URL = 'http://localhost/api/availabilities'

describe('Availabilities Router', () => {
  let teacherUser: any

  beforeAll(async () => {
    try {
      await db.execute(
        sql`TRUNCATE TABLE availabilities, teacher_profiles, profiles, users RESTART IDENTITY CASCADE;`
      )
    } catch (error) {
      console.error(
        '❌ Falha ao preparar o banco de dados para os testes:',
        error
      )
      throw error
    }
  })

  beforeEach(async () => {
    await db.execute(
      sql`TRUNCATE TABLE availabilities, teacher_profiles, profiles, users RESTART IDENTITY CASCADE;`
    )

    const [createdTeacher] = await db
      .insert(users)
      .values({
        email: 'teacher@gmail.com',
        passwordHash: '123',
        role: 'teacher',
      })
      .returning()

    teacherUser = createdTeacher

    await db.insert(profiles).values({
      userId: createdTeacher.id,
      firstName: 'John',
      lastName: 'Teacher',
      avatarUrl: 'https://avatar.com/john',
      bio: 'Experienced teacher.',
    })

    await db.insert(teacherProfiles).values({
      userId: createdTeacher.id,
      hourlyRate: '50',
      bioVideoUrl: 'https://youtube.com/watch?v=123',
      isVerified: true,
      averageRating: '4.50',
    })
  })

  it('should return empty array when no availabilities exist', async () => {
    const response = await app.handle(new Request(BASE_URL))

    expect(response.status).toBe(200)

    const data = await response.json()
    expect(Array.isArray(data)).toBe(true)
    expect(data.length).toBe(0)
  })

  it('should create an availability and return it in the list', async () => {
    const response = await app.handle(
      new Request(BASE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teacherId: teacherUser.id,
          dayOfWeek: 1,
          startTime: '08:00:00',
          endTime: '12:00:00',
        }),
      })
    )

    expect(response.status).toBe(201)

    const created = await response.json()
    expect(created).toHaveProperty('id')
    expect(created).toHaveProperty('teacherId', teacherUser.id)
    expect(created).toHaveProperty('dayOfWeek', 1)
    expect(created).toHaveProperty('startTime', '08:00:00')
    expect(created).toHaveProperty('endTime', '12:00:00')

    const listResponse = await app.handle(new Request(BASE_URL))
    expect(listResponse.status).toBe(200)

    const list = await listResponse.json()
    expect(Array.isArray(list)).toBe(true)
    expect(list.length).toBe(1)
    expect(list[0]).toHaveProperty('teacherId', teacherUser.id)
  })

  it('should retrieve an availability by id', async () => {
    const [availability] = await db
      .insert(availabilities)
      .values({
        teacherId: teacherUser.id,
        dayOfWeek: 2,
        startTime: '09:00:00',
        endTime: '13:00:00',
      })
      .returning()

    const response = await app.handle(
      new Request(`${BASE_URL}/${availability.id}`)
    )

    expect(response.status).toBe(200)

    const data = await response.json()
    expect(Array.isArray(data)).toBe(true)
    expect(data.length).toBe(1)
    expect(data[0]).toHaveProperty('id', availability.id)
    expect(data[0]).toHaveProperty('teacherId', teacherUser.id)
    expect(data[0]).toHaveProperty('dayOfWeek', 2)
    expect(data[0]).toHaveProperty('startTime', '09:00:00')
    expect(data[0]).toHaveProperty('endTime', '13:00:00')
  })

  it('should return empty array when availability id does not exist', async () => {
    const response = await app.handle(new Request(`${BASE_URL}/9999`))

    expect(response.status).toBe(200)

    const data = await response.json()
    expect(Array.isArray(data)).toBe(true)
    expect(data.length).toBe(0)
  })

  it('should update an availability and return the updated data', async () => {
    const [availability] = await db
      .insert(availabilities)
      .values({
        teacherId: teacherUser.id,
        dayOfWeek: 3,
        startTime: '10:00:00',
        endTime: '14:00:00',
      })
      .returning()

    const response = await app.handle(
      new Request(`${BASE_URL}/${availability.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teacherId: teacherUser.id,
          dayOfWeek: 4,
          startTime: '11:00:00',
          endTime: '15:00:00',
        }),
      })
    )

    expect(response.status).toBe(200)

    const data = await response.json()
    expect(data).toHaveProperty('id', availability.id)
    expect(data).toHaveProperty('teacherId', teacherUser.id)
    expect(data).toHaveProperty('dayOfWeek', 4)
    expect(data).toHaveProperty('startTime', '11:00:00')
    expect(data).toHaveProperty('endTime', '15:00:00')
  })

  it('should return undefined data when updating a non-existent availability', async () => {
    const response = await app.handle(
      new Request(`${BASE_URL}/9999`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teacherId: teacherUser.id,
          dayOfWeek: 5,
          startTime: '12:00:00',
          endTime: '16:00:00',
        }),
      })
    )

    expect(response.status).toBe(404)

    const data = await response.text()
    expect(data).toBe('Availability not found')
  })

  it('should delete an availability and return the deleted data', async () => {
    const [availability] = await db
      .insert(availabilities)
      .values({
        teacherId: teacherUser.id,
        dayOfWeek: 6,
        startTime: '07:00:00',
        endTime: '11:00:00',
      })
      .returning()

    const response = await app.handle(
      new Request(`${BASE_URL}/${availability.id}`, {
        method: 'DELETE',
      })
    )

    expect(response.status).toBe(200)

    const data = await response.json()
    expect(data).toHaveProperty('id', availability.id)
    expect(data).toHaveProperty('teacherId', teacherUser.id)
    expect(data).toHaveProperty('dayOfWeek', 6)
    expect(data).toHaveProperty('startTime', '07:00:00')
    expect(data).toHaveProperty('endTime', '11:00:00')
  })

  it('should return undefined data when deleting a non-existent availability', async () => {
    const response = await app.handle(
      new Request(`${BASE_URL}/9999`, {
        method: 'DELETE',
      })
    )

    expect(response.status).toBe(404)

    const responseText = await response.text()
    expect(responseText).toBe('Availability not found')
  })
})
