import Elysia, { t } from 'elysia'
import { and, eq, gt, isNull } from 'drizzle-orm'

import db from '@/db/connection'
import { authLinks, users } from '@/db/schema'
import { accountTypeSchema, auth } from '../auth'

const invalidLink = {
  code: 'INVALID_AUTH_LINK' as const,
  message: 'This authentication link is invalid or has expired. Please request a new one.',
}

const authenticateFromLink = new Elysia().use(auth).post(
  '/authenticate-from-link',
  async ({ body, authLinkJwt, signUser, status }) => {
    const payload = await authLinkJwt.verify(body.token)

    if (!payload) {
      return status(401, invalidLink)
    }

    const [consumedLink] = await db
      .update(authLinks)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(authLinks.code, payload.jti),
          eq(authLinks.email, payload.email),
          isNull(authLinks.usedAt),
          gt(authLinks.expiresAt, new Date())
        )
      )
      .returning({ email: authLinks.email })

    if (!consumedLink) {
      return status(401, invalidLink)
    }

    const email = consumedLink.email
    const accountType = payload.accountType ?? body.accountType ?? 'student'

    let user = await db.query.users.findFirst({
      where: (fields, { eq }) => eq(fields.email, email),
    })
    let isNewUser = false

    if (!user) {
      const [created] = await db
        .insert(users)
        .values({ email, role: accountType })
        .onConflictDoNothing({ target: users.email })
        .returning()

      user =
        created ??
        (await db.query.users.findFirst({
          where: (fields, { eq }) => eq(fields.email, email),
        }))
      isNewUser = Boolean(created)
    }

    if (!user) {
      throw new Error(`Failed to find or create user for ${email}`)
    }

    const sessionToken = await signUser({ sub: user.id, role: user.role })

    console.info(`[auth] ${isNewUser ? 'New user signed up' : 'User signed in'}: ${user.id}`)

    return {
      sessionToken,
      isNewUser,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
      },
    }
  },
  {
    body: t.Object({
      token: t.String({ minLength: 1 }),
      accountType: t.Optional(accountTypeSchema),
    }),
  }
)

export default authenticateFromLink
