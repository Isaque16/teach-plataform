import { beforeAll, beforeEach, describe, expect, it } from 'bun:test'
import { faker } from '@faker-js/faker'
import { sql } from 'drizzle-orm'

import app from '@/http/server'
import db from '@/db/connection'
import { users, profiles, teacherProfiles } from '@/db/schema'

const BASE_URL = 'http://localhost/api/teachers'

const generateFakeTeacherData = () => ({
  user: {
    email: faker.internet.email(),
    role: 'teacher' as const,
  },
  profile: {
    firstName: faker.person.firstName(),
    lastName: faker.person.lastName(),
    avatarUrl: faker.image.avatar(),
    country: faker.location.country(),
    timezone: faker.location.timeZone(),
    bio: faker.lorem.paragraph(),
  },
  teacherProfile: {
    hourlyRate: faker.number
      .float({ min: 20, max: 100, fractionDigits: 2 })
      .toString(),
    bioVideoUrl: faker.internet.url(),
    isVerified: faker.datatype.boolean(),
    averageRating: faker.number
      .float({ min: 1, max: 5, fractionDigits: 2 })
      .toString(),
  },
})

describe('Teachers Router', () => {
  let sharedTeacherUser: any
  let sharedTeacherProfile: any

  beforeAll(async () => {
    try {
      await db.execute(
        sql`TRUNCATE TABLE users, teacher_profiles RESTART IDENTITY CASCADE;`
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
    await db.execute(sql`TRUNCATE TABLE users RESTART IDENTITY CASCADE;`)

    const fake = generateFakeTeacherData()

    const [teacherUser] = await db.insert(users).values(fake.user).returning()

    await db.insert(profiles).values({
      userId: teacherUser.id,
      ...fake.profile,
    })

    const [teacherProfile] = await db
      .insert(teacherProfiles)
      .values({
        userId: teacherUser.id,
        ...fake.teacherProfile,
      })
      .returning()

    sharedTeacherUser = teacherUser
    sharedTeacherProfile = teacherProfile
  })

  it('should return a list of teachers', async () => {
    const response = await app.handle(new Request(BASE_URL))

    expect(response.status).toBe(200)

    const data = await response.json()
    expect(Array.isArray(data.data)).toBe(true)
    expect(data.data).toHaveLength(1)
  })

  it('should return a specific teacher with id', async () => {
    const response = await app.handle(
      new Request(`${BASE_URL}/${sharedTeacherProfile.id}`)
    )

    expect(response.status).toBe(200)

    const data = await response.json()
    expect(data).toHaveProperty('id', sharedTeacherProfile.id)
  })

  it('should return 404 when teacher does not exist', async () => {
    const response = await app.handle(new Request(`${BASE_URL}/9999`))

    expect(response.status).toBe(404)

    const error = await response.json()
    expect(error.message).toBe('Teacher with ID 9999 not found')
  })

  it('should require authentication to create a teacher profile', async () => {
    const fake = generateFakeTeacherData()

    const [newUser] = await db.insert(users).values(fake.user).returning()

    const response = await app.handle(
      new Request(BASE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: `${fake.profile.firstName} ${fake.profile.lastName}`,
          hourlyRate: Number(fake.teacherProfile.hourlyRate),
          bioVideoUrl: fake.teacherProfile.bioVideoUrl,
        }),
      })
    )

    expect(newUser).toHaveProperty('id')
    expect(response.status).toBe(401)
  })

  it('should require authentication to update a teacher profile', async () => {
    const fake = generateFakeTeacherData()

    const response = await app.handle(
      new Request(`${BASE_URL}/${sharedTeacherProfile.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hourlyRate: Number(fake.teacherProfile.hourlyRate),
          bioVideoUrl: fake.teacherProfile.bioVideoUrl,
        }),
      })
    )

    expect(response.status).toBe(401)
  })

  it('should require authentication to delete a teacher profile', async () => {
    const response = await app.handle(
      new Request(`${BASE_URL}/${sharedTeacherProfile.id}`, {
        method: 'DELETE',
      })
    )

    expect(response.status).toBe(401)
  })
})
