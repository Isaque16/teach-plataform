import { beforeAll, beforeEach, describe, expect, it } from 'bun:test'
import app from '@/http/server'
import db from '@/db/connection'
import { sql } from 'drizzle-orm'
import { subjects } from '@/db/schema'

const BASE_URL = 'http://localhost/api/subjects'

describe('Subjects Router', () => {
  beforeAll(async () => {
    try {
      await db.execute(sql`TRUNCATE TABLE subjects RESTART IDENTITY CASCADE;`)
    } catch (error) {
      console.error(
        '❌ Falha ao preparar o banco de dados para os testes:',
        error
      )
      throw error
    }
  })

  beforeEach(async () => {
    await db.execute(sql`TRUNCATE TABLE subjects RESTART IDENTITY CASCADE;`)
  })

  it('should return empty array when no subjects exist', async () => {
    const request = new Request(BASE_URL)
    const response = await app.handle(request)

    expect(response.status).toBe(200)

    const data = await response.json()
    expect(Array.isArray(data)).toBe(true)
    expect(data.length).toBe(0)
  })

  it('should create a new subject and appear in list with generated slug', async () => {
    const requestCreate = new Request(BASE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Mathematics' }),
    })

    const createResponse = await app.handle(requestCreate)
    expect(createResponse.status).toBe(201)

    const listResponse = await app.handle(new Request(BASE_URL))
    expect(listResponse.status).toBe(200)

    const list = await listResponse.json()
    expect(Array.isArray(list)).toBe(true)
    expect(list.length).toBe(1)
    expect(list[0]).toHaveProperty('name', 'Mathematics')
    expect(list[0]).toHaveProperty('slug', 'mathematics')
  })

  it('should retrieve a subject by slug', async () => {
    await db.insert(subjects).values({ name: 'Physics', slug: 'physics' })

    const response = await app.handle(new Request(`${BASE_URL}/physics`))
    expect(response.status).toBe(200)

    const data = await response.json()
    expect(Array.isArray(data)).toBe(true)
    expect(data.length).toBe(1)
    expect(data[0]).toHaveProperty('name', 'Physics')
    expect(data[0]).toHaveProperty('slug', 'physics')
  })

  it('should return empty array when fetching non-existent slug', async () => {
    const response = await app.handle(
      new Request(`${BASE_URL}/no-such-subject`)
    )
    expect(response.status).toBe(200)

    const data = await response.json()
    expect(Array.isArray(data)).toBe(true)
    expect(data.length).toBe(0)
  })

  it('should update subject name and slug via PUT and be retrievable by new slug', async () => {
    await db.insert(subjects).values({ name: 'Old Name', slug: 'old-name' })

    const requestUpdate = new Request(`${BASE_URL}/old-name`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'New Name With Spaces' }),
    })

    const updateResponse = await app.handle(requestUpdate)
    expect(updateResponse.status).toBe(200)

    const getNew = await app.handle(
      new Request(`${BASE_URL}/new-name-with-spaces`)
    )
    expect(getNew.status).toBe(200)

    const data = await getNew.json()
    expect(Array.isArray(data)).toBe(true)
    expect(data.length).toBe(1)
    expect(data[0]).toHaveProperty('name', 'New Name With Spaces')
    expect(data[0]).toHaveProperty('slug', 'new-name-with-spaces')
  })

  it('should delete a subject and not be retrievable afterwards', async () => {
    await db.insert(subjects).values({ name: 'To Delete', slug: 'to-delete' })

    const deleteResponse = await app.handle(
      new Request(`${BASE_URL}/to-delete`, { method: 'DELETE' })
    )
    expect(deleteResponse.status).toBe(200)

    const getResponse = await app.handle(new Request(`${BASE_URL}/to-delete`))
    expect(getResponse.status).toBe(200)

    const data = await getResponse.json()
    expect(Array.isArray(data)).toBe(true)
    expect(data.length).toBe(0)
  })

  it('should normalize name into slug by removing special characters and collapsing spaces', async () => {
    const requestCreate = new Request(BASE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Advanced Math! & Concepts' }),
    })

    const createResponse = await app.handle(requestCreate)
    expect(createResponse.status).toBe(201)

    const listResponse = await app.handle(new Request(BASE_URL))
    expect(listResponse.status).toBe(200)

    const list = await listResponse.json()
    expect(Array.isArray(list)).toBe(true)
    expect(list.length).toBe(1)
    expect(list[0]).toHaveProperty('name', 'Advanced Math! & Concepts')
    expect(list[0]).toHaveProperty('slug', 'advanced-math-concepts')
  })
})
