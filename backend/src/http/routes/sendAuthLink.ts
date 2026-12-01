import Elysia, { t } from 'elysia'
import { createId } from '@paralleldrive/cuid2'
import { and, asc, eq, gte, sql } from 'drizzle-orm'

import db from '@/db/connection'
import { authLinks } from '@/db/schema'
import { env } from '@/env'
import { sendMail } from '@/http/lib/mail'
import { AUTH_LINK_TTL_MINUTES, accountTypeSchema, auth } from '@/http/auth'

export const AUTH_LINK_RATE_LIMIT = 3
export const AUTH_LINK_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000 // 1 hour

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase()
}

function buildEmail(link: string) {
  const text = [
    'Hi!',
    '',
    'Use the link below to sign in to Teach Platform:',
    link,
    '',
    `This link expires in ${AUTH_LINK_TTL_MINUTES} minutes and can only be used once.`,
    "If you didn't request it, you can safely ignore this email.",
  ].join('\n')

  const html = `
    <p>Hi!</p>
    <p>Use the button below to sign in to <strong>Teach Platform</strong>:</p>
    <p><a href="${link}" style="display:inline-block;padding:12px 20px;background:#f97316;color:#fff;border-radius:8px;text-decoration:none;font-weight:600">Sign in to Teach Platform</a></p>
    <p>Or copy and paste this URL into your browser:<br><a href="${link}">${link}</a></p>
    <p style="color:#6b7280;font-size:12px">This link expires in ${AUTH_LINK_TTL_MINUTES} minutes and can only be used once. If you didn't request it, you can safely ignore this email.</p>
  `

  return { text, html }
}

export const sendAuthLink = new Elysia().use(auth).post(
  '/send-auth-link',
  async ({ body, authLinkJwt, status, set }) => {
    const email = normalizeEmail(body.email)
    const now = Date.now()

    const jti = createId()
    const rateLimit = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${email}, 0))`)

      const recentLinks = await tx
        .select({ createdAt: authLinks.createdAt })
        .from(authLinks)
        .where(
          and(
            eq(authLinks.email, email),
            gte(authLinks.createdAt, new Date(now - AUTH_LINK_RATE_LIMIT_WINDOW_MS))
          )
        )
        .orderBy(asc(authLinks.createdAt))

      if (recentLinks.length >= AUTH_LINK_RATE_LIMIT) {
        const oldest = recentLinks[0].createdAt.getTime()

        return {
          limited: true as const,
          retryAfterSeconds: Math.max(
            1,
            Math.ceil((oldest + AUTH_LINK_RATE_LIMIT_WINDOW_MS - now) / 1000)
          ),
        }
      }

      const expiresAt = new Date(now + AUTH_LINK_TTL_MINUTES * 60 * 1000)
      await tx.insert(authLinks).values({ code: jti, email, expiresAt })

      return { limited: false as const, expiresAt }
    })

    if (rateLimit.limited) {
      const { retryAfterSeconds } = rateLimit
      console.warn(`[auth] Rate limit reached for ${email}`)
      set.headers['retry-after'] = String(retryAfterSeconds)

      return status(429, {
        code: 'RATE_LIMITED' as const,
        message: 'Too many authentication links requested. Please try again later.',
        retryAfterSeconds,
      })
    }

    const expiresAt = rateLimit.expiresAt
    const token = await authLinkJwt.sign({
      jti,
      email,
      purpose: 'auth-link',
      ...(body.accountType ? { accountType: body.accountType } : {}),
    })

    const verifyLink = new URL('/verify-email', env.FRONTEND_URL)
    verifyLink.searchParams.set('token', token)

    try {
      await sendMail({
        to: email,
        subject: 'Your Teach Platform sign-in link',
        ...buildEmail(verifyLink.toString()),
      })
    } catch (error) {
      console.error(`[auth] Failed to send auth link to ${email}`, error)

      // Don't let a delivery failure consume one of the user's attempts.
      await db.delete(authLinks).where(eq(authLinks.code, jti))

      return status(503, {
        code: 'EMAIL_DELIVERY_FAILED' as const,
        message: 'Could not send the authentication email. Please try again later.',
      })
    }

    console.info(`[auth] Auth link sent to ${email} (expires ${expiresAt.toISOString()})`)

    return {
      success: true as const,
      message: 'Check your email for the authentication link.',
    }
  },
  {
    body: t.Object({
      email: t.String({ format: 'email', maxLength: 255 }),
      accountType: t.Optional(accountTypeSchema),
    }),
  }
)
