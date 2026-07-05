import { beforeAll, beforeEach, describe, expect, it } from 'bun:test'
import { faker } from '@faker-js/faker'
import { sql } from 'drizzle-orm'

import app from '@/http/server'
import db from '@/db/connection'
import { subjects } from '@/db/schema'

const BASE_URL = 'http://localhost/api/subjects'

function generateFakeSubject(customName?: string) {
  const name = customName || `${faker.word.adjective()} ${faker.book.genre()}`
  const slug = faker.helpers.slugify(name).toLowerCase()

  return { name, slug }
}

describe('Subjects Router', () => {
  beforeAll(async () => {
    try {
      await db.execute(sql`TRUNCATE TABLE subjects RESTART IDENTITY CASCADE;`)
    } catch (error) {
      console.error('❌ Falha ao preparar o banco de dados para os testes:', error)
      throw error
    }
  })

  beforeEach(async () => {
    await db.execute(sql`TRUNCATE TABLE subjects RESTART IDENTITY CASCADE;`)
  })

  it('should return empty array when no subjects exist', async () => {
    const response = await app.handle(new Request(BASE_URL))
    expect(response.status).toBe(200)

    const data = await response.json()
    expect(Array.isArray(data)).toBe(true)
    expect(data.length).toBe(0)
  })

  it('should create a new subject and appear in list with generated slug', async () => {
    const fake = generateFakeSubject()

    const createResponse = await app.handle(
      new Request(BASE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: fake.name }),
      })
    )
    expect(createResponse.status).toBe(201)

    const listResponse = await app.handle(new Request(BASE_URL))
    expect(listResponse.status).toBe(200)

    const list = await listResponse.json()
    expect(Array.isArray(list)).toBe(true)
    expect(list.length).toBe(1)
    expect(list[0]).toHaveProperty('name', fake.name)
    expect(list[0]).toHaveProperty('slug', fake.slug)
  })

  it('should retrieve a subject by slug', async () => {
    const fake = generateFakeSubject()
    await db.insert(subjects).values(fake)

    const response = await app.handle(new Request(`${BASE_URL}/${fake.slug}`))
    expect(response.status).toBe(200)

    const data = await response.json()
    expect(data).toHaveProperty('name', fake.name)
    expect(data).toHaveProperty('slug', fake.slug)
  })

  it('should return 404 when fetching non-existent slug', async () => {
    const response = await app.handle(new Request(`${BASE_URL}/no-such-subject-slug`))
    expect(response.status).toBe(404)
  })

  it('should update subject name and slug via PUT and be retrievable by new slug', async () => {
    const initialFake = generateFakeSubject()
    await db.insert(subjects).values(initialFake)

    const updatedFake = generateFakeSubject()

    const updateResponse = await app.handle(
      new Request(`${BASE_URL}/${initialFake.slug}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: updatedFake.name }),
      })
    )
    expect(updateResponse.status).toBe(200)

    const getNew = await app.handle(new Request(`${BASE_URL}/${updatedFake.slug}`))
    expect(getNew.status).toBe(200)

    const data = await getNew.json()
    expect(data).toHaveProperty('name', updatedFake.name)
    expect(data).toHaveProperty('slug', updatedFake.slug)
  })

  it('should delete a subject and not be retrievable afterwards', async () => {
    const fake = generateFakeSubject()
    await db.insert(subjects).values(fake)

    const deleteResponse = await app.handle(
      new Request(`${BASE_URL}/${fake.slug}`, { method: 'DELETE' })
    )
    expect(deleteResponse.status).toBe(200)

    const getResponse = await app.handle(new Request(`${BASE_URL}/${fake.slug}`))
    expect(getResponse.status).toBe(404)
  })

  it('should normalize name into slug by removing special characters and collapsing spaces', async () => {
    const specialName = 'Advanced Math! & Concepts @'
    const expectedSlug = 'advanced-math-concepts'

    const createResponse = await app.handle(
      new Request(BASE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: specialName }),
      })
    )
    expect(createResponse.status).toBe(201)

    const listResponse = await app.handle(new Request(BASE_URL))
    expect(listResponse.status).toBe(200)

    const list = await listResponse.json()
    expect(Array.isArray(list)).toBe(true)
    expect(list.length).toBe(1)
    expect(list[0]).toHaveProperty('name', specialName)
    expect(list[0]).toHaveProperty('slug', expectedSlug)
  })
})
