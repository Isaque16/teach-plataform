import { beforeAll, beforeEach, describe, expect, it } from 'bun:test'
import { faker } from '@faker-js/faker'
import { sql } from 'drizzle-orm'

import app from '@/http/server'
import db from '@/db/connection'
import { availabilities, users, profiles, teacherProfiles } from '@/db/schema'

const BASE_URL = 'http://localhost/api/availabilities'

function generateFakeAvailability(teacherId: string) {
  const startTime = faker.date.past().toTimeString().split(' ')[0]
  const endTime = faker.date.future().toTimeString().split(' ')[0]

  return {
    teacherId,
    dayOfWeek: faker.number.int({ min: 0, max: 6 }),
    startTime,
    endTime,
  }
}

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
        email: faker.internet.email(),
        role: 'teacher',
      })
      .returning()

    await db.insert(profiles).values({
      userId: createdTeacher.id,
      firstName: faker.person.firstName(),
      lastName: faker.person.lastName(),
      country: faker.location.country(),
      timezone: faker.date.past().toString(),
      avatarUrl: faker.image.avatar(),
      bio: faker.lorem.paragraph(),
    })

    const [teacherProfileRecord] = await db
      .insert(teacherProfiles)
      .values({
        userId: createdTeacher.id,
        hourlyRate: faker.number
          .float({ min: 20, max: 50, fractionDigits: 2 })
          .toString(),
        bioVideoUrl: faker.internet.url(),
        isVerified: true,
        averageRating: faker.number
          .float({ min: 0, max: 5, fractionDigits: 2 })
          .toString(),
      })
      .returning()

    teacherUser = teacherProfileRecord
  })

  it('should return empty array when no availabilities exist', async () => {
    const response = await app.handle(new Request(BASE_URL))
    expect(response.status).toBe(200)

    const data = await response.json()
    expect(Array.isArray(data)).toBe(true)
    expect(data.length).toBe(0)
  })

  it('should create an availability and return it in the list', async () => {
    const bodyRequest = generateFakeAvailability(teacherUser.id)

    const response = await app.handle(
      new Request(BASE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyRequest),
      })
    )
    expect(response.status).toBe(201)

    const listResponse = await app.handle(new Request(BASE_URL))
    expect(listResponse.status).toBe(200)

    const list = await listResponse.json()
    expect(list.length).toBe(1)
    expect(list[0]).toHaveProperty('teacherId', bodyRequest.teacherId)
    expect(list[0]).toHaveProperty('dayOfWeek', bodyRequest.dayOfWeek)
    expect(list[0]).toHaveProperty('startTime', bodyRequest.startTime)
    expect(list[0]).toHaveProperty('endTime', bodyRequest.endTime)
  })

  it('should retrieve an availability by id', async () => {
    const fakeData = generateFakeAvailability(teacherUser.id)
    const [availability] = await db
      .insert(availabilities)
      .values(fakeData)
      .returning()

    const response = await app.handle(
      new Request(`${BASE_URL}/${availability.id}`)
    )
    expect(response.status).toBe(200)

    const data = await response.json()
    const record = Array.isArray(data) ? data[0] : data // Previne caso sua rota retorne objeto ou array

    expect(record).toHaveProperty('id', availability.id)
    expect(record).toHaveProperty('teacherId', fakeData.teacherId)
    expect(record).toHaveProperty('dayOfWeek', fakeData.dayOfWeek)
    expect(record).toHaveProperty('startTime', fakeData.startTime)
    expect(record).toHaveProperty('endTime', fakeData.endTime)
  })

  it('should return an error message when trying to retrieve a non-existent availability', async () => {
    const response = await app.handle(new Request(`${BASE_URL}/9999`))
    expect(response.status).toBe(404)

    const { message: errorMessage } = await response.json()
    expect(errorMessage).toBe('Availability with id 9999 not found')
  })

  it('should update an availability and return the updated data', async () => {
    const initialFakeData = generateFakeAvailability(teacherUser.id)
    const [availability] = await db
      .insert(availabilities)
      .values(initialFakeData)
      .returning()

    const updatedFakeData = generateFakeAvailability(teacherUser.id)

    const response = await app.handle(
      new Request(`${BASE_URL}/${availability.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedFakeData),
      })
    )
    expect(response.status).toBe(200)

    const { data } = await response.json()
    expect(data).toHaveProperty('id', availability.id)
    expect(data).toHaveProperty('teacherId', updatedFakeData.teacherId)
    expect(data).toHaveProperty('dayOfWeek', updatedFakeData.dayOfWeek)
    expect(data).toHaveProperty('startTime', updatedFakeData.startTime)
    expect(data).toHaveProperty('endTime', updatedFakeData.endTime)
  })

  it('should return an error message when trying to update a non-existent availability', async () => {
    const updatedFakeData = generateFakeAvailability(teacherUser.id)

    const response = await app.handle(
      new Request(`${BASE_URL}/9999`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedFakeData),
      })
    )
    expect(response.status).toBe(404)

    const { message: errorMessage } = await response.json()
    expect(errorMessage).toBe('Availability with id 9999 not found')
  })

  it('should delete an availability and return the deleted data', async () => {
    const fakeData = generateFakeAvailability(teacherUser.id)
    const [availability] = await db
      .insert(availabilities)
      .values(fakeData)
      .returning()

    const response = await app.handle(
      new Request(`${BASE_URL}/${availability.id}`, { method: 'DELETE' })
    )
    expect(response.status).toBe(200)

    const { data } = await response.json()
    expect(data).toHaveProperty('id', availability.id)
    expect(data).toHaveProperty('teacherId', fakeData.teacherId)
    expect(data).toHaveProperty('dayOfWeek', fakeData.dayOfWeek)
    expect(data).toHaveProperty('startTime', fakeData.startTime)
    expect(data).toHaveProperty('endTime', fakeData.endTime)
  })

  it('should return an error message when trying to delete a non-existent availability', async () => {
    const response = await app.handle(
      new Request(`${BASE_URL}/9999`, { method: 'DELETE' })
    )
    expect(response.status).toBe(404)

    const { message: errorMessage } = await response.json()
    expect(errorMessage).toBe('Availability with id 9999 not found')
  })
})
