import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'bun:test'
import { eq, inArray } from 'drizzle-orm'

import app from '@/http/server'
import db from '@/db/connection'
import { authLinks, users } from '@/db/schema'
import { configureMailTransport, outbox } from '@/http/lib/mail'
import { AUTH_LINK_RATE_LIMIT } from '@/http/routes/sendAuthLink'

const API = 'http://localhost/api'
const testEmails = new Set<string>()

function testEmail() {
  return `auth-${crypto.randomUUID()}@example.test`
}

function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  return app.handle(
    new Request(`${API}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    })
  )
}

function requestLink(email: string, accountType?: 'student' | 'teacher') {
  testEmails.add(email.trim().toLowerCase())
  return post('/send-auth-link', accountType ? { email, accountType } : { email })
}

/** Extracts the token from the last email sent to `email`. */
function tokenFromOutbox(email: string) {
  const message = [...outbox].reverse().find((m) => m.to === email)
  if (!message) throw new Error(`No email sent to ${email}`)

  const url = message.text.match(/https?:\/\/\S+\/verify-email\?token=\S+/)?.[0]
  if (!url) throw new Error('Verify link not found in email')

  return new URL(url).searchParams.get('token') as string
}

async function signIn(email: string, accountType?: 'student' | 'teacher') {
  await requestLink(email, accountType)
  const response = await post('/authenticate-from-link', { token: tokenFromOutbox(email) })
  return { response, data: await response.json() }
}

describe('Email-link authentication', () => {
  beforeAll(() => {
    configureMailTransport('memory')
  })

  beforeEach(async () => {
    outbox.length = 0
  })

  afterAll(async () => {
    const emails = [...testEmails]
    if (emails.length === 0) return

    await db.delete(authLinks).where(inArray(authLinks.email, emails))
    await db.delete(users).where(inArray(users.email, emails))
  })

  describe('POST /api/send-auth-link', () => {
    it('sends an email with a link to the frontend verify page', async () => {
      const email = testEmail()

      const response = await requestLink(email)
      expect(response.status).toBe(200)
      expect(await response.json()).toEqual({
        success: true,
        message: 'Check your email for the authentication link.',
      })

      expect(outbox).toHaveLength(1)
      expect(outbox[0].to).toBe(email)
      expect(outbox[0].text).toContain('/verify-email?token=')

      const links = await db.select().from(authLinks).where(eq(authLinks.email, email))
      expect(links).toHaveLength(1)
      expect(links[0].email).toBe(email)
      expect(links[0].usedAt).toBeNull()
      expect(links[0].expiresAt.getTime()).toBeGreaterThan(Date.now())
    })

    it('normalizes the email to lowercase', async () => {
      const response = await requestLink('John.Doe@Example.COM')
      expect(response.status).toBe(200)
      expect(outbox.findIndex((m) => m.to === 'john.doe@example.com')).toBe(0)

      const [link] = await db
        .select()
        .from(authLinks)
        .where(eq(authLinks.email, 'john.doe@example.com'))
      expect(link.email).toBe('john.doe@example.com')
    })

    it('rejects an invalid email', async () => {
      const response = await post('/send-auth-link', { email: 'not-an-email' })
      expect(response.status).toBe(422)
      expect(outbox).toHaveLength(0)
    })

    it('rejects admin as a self-assigned account type', async () => {
      const response = await post('/send-auth-link', {
        email: testEmail(),
        accountType: 'admin',
      })
      expect(response.status).toBe(422)
    })

    it(`rate limits to ${AUTH_LINK_RATE_LIMIT} links per email per hour`, async () => {
      const email = testEmail()

      for (let i = 0; i < AUTH_LINK_RATE_LIMIT; i++) {
        expect((await requestLink(email)).status).toBe(200)
      }

      const limited = await requestLink(email)
      expect(limited.status).toBe(429)
      expect(Number(limited.headers.get('retry-after'))).toBeGreaterThan(0)
      expect((await limited.json()).code).toBe('RATE_LIMITED')
      expect(outbox).toHaveLength(AUTH_LINK_RATE_LIMIT)

      // Other emails are not affected
      expect((await requestLink(testEmail())).status).toBe(200)
    })

    it('enforces the rate limit when requests arrive concurrently', async () => {
      const email = testEmail()
      const responses = await Promise.all(
        Array.from({ length: AUTH_LINK_RATE_LIMIT + 2 }, () => requestLink(email))
      )

      expect(responses.filter((response) => response.status === 200)).toHaveLength(
        AUTH_LINK_RATE_LIMIT
      )
      expect(responses.filter((response) => response.status === 429)).toHaveLength(2)
      expect(outbox).toHaveLength(AUTH_LINK_RATE_LIMIT)

      const links = await db.select().from(authLinks).where(eq(authLinks.email, email))
      expect(links).toHaveLength(AUTH_LINK_RATE_LIMIT)
    })
  })

  describe('POST /api/authenticate-from-link', () => {
    it('creates a new user and returns a session token + httpOnly cookie', async () => {
      const email = testEmail()
      await requestLink(email, 'teacher')

      const response = await post('/authenticate-from-link', { token: tokenFromOutbox(email) })
      expect(response.status).toBe(200)

      const data = await response.json()
      expect(data.isNewUser).toBe(true)
      expect(typeof data.sessionToken).toBe('string')
      expect(data.user).toMatchObject({ email, role: 'teacher' })

      const cookie = response.headers.get('set-cookie') ?? ''
      expect(cookie).toContain('auth=')
      expect(cookie.toLowerCase()).toContain('httponly')

      const dbUsers = await db.select().from(users).where(eq(users.email, email))
      expect(dbUsers).toHaveLength(1)
      expect(dbUsers[0].role).toBe('teacher')
    })

    it('defaults new users to student', async () => {
      const { data } = await signIn(testEmail())
      expect(data.user.role).toBe('student')
    })

    it('signs in an existing user without changing their role', async () => {
      const email = testEmail()
      const [existing] = await db.insert(users).values({ email, role: 'teacher' }).returning()

      const { response, data } = await signIn(email, 'student')
      expect(response.status).toBe(200)
      expect(data.isNewUser).toBe(false)
      expect(data.user).toMatchObject({ id: existing.id, role: 'teacher' })
    })

    it('rejects a token that was already used', async () => {
      const email = testEmail()
      await requestLink(email)
      const token = tokenFromOutbox(email)

      expect((await post('/authenticate-from-link', { token })).status).toBe(200)

      const reused = await post('/authenticate-from-link', { token })
      expect(reused.status).toBe(401)
      expect((await reused.json()).code).toBe('INVALID_AUTH_LINK')
    })

    it('rejects an expired link', async () => {
      const email = testEmail()
      await requestLink(email)
      await db
        .update(authLinks)
        .set({ expiresAt: new Date(Date.now() - 1000) })
        .where(eq(authLinks.email, email))

      const response = await post('/authenticate-from-link', { token: tokenFromOutbox(email) })
      expect(response.status).toBe(401)
    })

    it('rejects a malformed or tampered token', async () => {
      expect((await post('/authenticate-from-link', { token: 'garbage' })).status).toBe(401)

      const email = testEmail()
      await requestLink(email)
      const token = tokenFromOutbox(email)
      const tampered = `${token.slice(0, -2)}${token.endsWith('aa') ? 'bb' : 'aa'}`

      expect((await post('/authenticate-from-link', { token: tampered })).status).toBe(401)
    })
  })

  describe('Auth middleware (GET /api/me)', () => {
    it('returns the user with a valid Bearer token', async () => {
      const email = testEmail()
      const { data } = await signIn(email)

      const response = await app.handle(
        new Request(`${API}/me`, { headers: { Authorization: `Bearer ${data.sessionToken}` } })
      )
      expect(response.status).toBe(200)
      expect(await response.json()).toMatchObject({ id: data.user.id, email })
    })

    it('accepts the session cookie', async () => {
      const { data } = await signIn(testEmail())

      const response = await app.handle(
        new Request(`${API}/me`, { headers: { Cookie: `auth=${data.sessionToken}` } })
      )
      expect(response.status).toBe(200)
    })

    it('returns 401 without a token', async () => {
      const response = await app.handle(new Request(`${API}/me`))
      expect(response.status).toBe(401)
      expect((await response.json()).code).toBe('UNAUTHORIZED')
    })

    it('returns 401 with an invalid token', async () => {
      const response = await app.handle(
        new Request(`${API}/me`, { headers: { Authorization: 'Bearer invalid.token.here' } })
      )
      expect(response.status).toBe(401)
    })

    it('does not accept an auth-link token as a session token', async () => {
      const email = testEmail()
      await requestLink(email)

      const response = await app.handle(
        new Request(`${API}/me`, {
          headers: { Authorization: `Bearer ${tokenFromOutbox(email)}` },
        })
      )
      expect(response.status).toBe(401)
    })

    it('returns 401 when the user no longer exists', async () => {
      const { data } = await signIn(testEmail())
      await db.delete(users).where(eq(users.id, data.user.id))

      const response = await app.handle(
        new Request(`${API}/me`, { headers: { Authorization: `Bearer ${data.sessionToken}` } })
      )
      expect(response.status).toBe(401)
    })
  })
})
