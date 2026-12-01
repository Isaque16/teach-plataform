import { Elysia, t, type Static } from 'elysia'
import jwt from '@elysiajs/jwt'

import db from '@/db/connection'
import { env } from '@/env'
import { UnauthorizedError } from './errors/unauthorizedError'

export const SESSION_COOKIE_NAME = 'auth'
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7
export const AUTH_LINK_TTL_MINUTES = 15

export const accountTypeSchema = t.Union([t.Literal('student'), t.Literal('teacher')])
export type AccountType = Static<typeof accountTypeSchema>

const sessionPayload = t.Object({
  sub: t.String(),
  role: t.Optional(t.Union([t.Literal('student'), t.Literal('teacher'), t.Literal('admin')])),
})

export type SessionPayload = Static<typeof sessionPayload>

const authLinkPayload = t.Object({
  jti: t.String(),
  email: t.String(),
  purpose: t.Literal('auth-link'),
  accountType: t.Optional(accountTypeSchema),
})

/**
 * Extracts the token from an `Authorization: Bearer <token>` header.
 */
export function extractBearerToken(header?: string | null): string | null {
  if (!header) return null

  const [scheme, token] = header.trim().split(/\s+/)

  return scheme?.toLowerCase() === 'bearer' && token ? token : null
}

/**
 * Session token resolution order: `Authorization` header first, then the session cookie.
 */
function readSessionToken(authorization: string | undefined, cookieValue: unknown) {
  const fromHeader = extractBearerToken(authorization)
  if (fromHeader) return fromHeader

  return typeof cookieValue === 'string' && cookieValue.length > 0 ? cookieValue : null
}

const unauthorizedBody = (message: string) => ({ code: 'UNAUTHORIZED' as const, message })

/**
 * Authentication plugin.
 *
 * Usage on a private endpoint:
 *
 * ```ts
 * new Elysia()
 *   .use(auth)
 *   .get('/private', ({ user }) => user, { auth: true })
 * ```
 *
 * The `auth: true` macro reads the token from `Authorization: Bearer <token>`
 * (or the `auth` cookie), validates it, loads the user and exposes it as
 * `context.user`. Requests without a valid token get a `401`.
 */
export const auth = new Elysia({ name: 'auth' })
  .error({
    UNAUTHORIZED: UnauthorizedError,
  })
  .onError({ as: 'scoped' }, ({ error, code, set }) => {
    switch (code) {
      case 'UNAUTHORIZED': {
        set.status = 401
        return unauthorizedBody(error.message)
      }
    }
  })
  .use(
    jwt({
      name: 'jwt',
      secret: env.JWT_SECRET_KEY,
      schema: sessionPayload,
      exp: `${SESSION_TTL_SECONDS}s`,
    })
  )
  .use(
    jwt({
      name: 'authLinkJwt',
      secret: `${env.JWT_SECRET_KEY}:auth-link`,
      schema: authLinkPayload,
      exp: `${AUTH_LINK_TTL_MINUTES}m`,
    })
  )
  .derive({ as: 'global' }, ({ jwt, headers, cookie }) => {
    const sessionCookie = cookie[SESSION_COOKIE_NAME]

    return {
      /** Signs a session JWT, stores it in a secure httpOnly cookie and returns it. */
      signUser: async (payload: SessionPayload) => {
        const token = await jwt.sign(payload)

        sessionCookie.set({
          value: token,
          httpOnly: true,
          secure: env.NODE_ENV === 'production',
          sameSite: 'lax',
          maxAge: SESSION_TTL_SECONDS,
          path: '/',
        })

        return token
      },

      signOut: () => {
        sessionCookie.remove()
      },

      getCurrentUser: async () => {
        const token = readSessionToken(headers.authorization, sessionCookie.value)
        const payload = token ? await jwt.verify(token) : false

        if (!payload) {
          throw new UnauthorizedError()
        }

        return {
          userId: payload.sub,
          role: payload.role,
        }
      },
    }
  })
  .macro({
    auth: {
      async resolve({ jwt, headers, cookie, status }) {
        const token = readSessionToken(headers.authorization, cookie[SESSION_COOKIE_NAME]?.value)

        if (!token) {
          return status(401, unauthorizedBody('Authentication required.'))
        }

        const payload = await jwt.verify(token)

        if (!payload) {
          return status(401, unauthorizedBody('Invalid or expired session token.'))
        }

        const user = await db.query.users.findFirst({
          where: (fields, { eq }) => eq(fields.id, payload.sub),
        })

        if (!user) {
          return status(401, unauthorizedBody('User not found.'))
        }

        return { user }
      },
    },
  })
