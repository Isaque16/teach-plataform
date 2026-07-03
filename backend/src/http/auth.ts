import { Elysia, t, type Static } from 'elysia'
import jwt from '@elysiajs/jwt'

import { env } from '@/env'
import { UnauthorizedError } from './errors/unauthorized-error'

const jwtPayload = t.Object({
  sub: t.String(),
})

export const auth = new Elysia()
  .error({
    UNAUTHORIZED: UnauthorizedError,
  })
  .onError(({ error, code, set }) => {
    switch (code) {
      case 'UNAUTHORIZED': {
        set.status = 401
        return {
          code,
          message: error.message,
        }
      }
    }
  })
  .use(
    jwt({
      secret: env.JWT_SECRET_KEY,
      schema: jwtPayload,
    })
  )
  .derive({ as: 'global' }, ({ jwt, cookie: { auth } }) => ({
    signUser: async (payload: Static<typeof jwtPayload>) => {
      auth.set({
        value: await jwt.sign(payload),
        httpOnly: true,
        maxAge: 60 * 60 * 24 * 7,
        path: '/',
      })
    },

    signOut: () => {
      auth.remove()
    },

    getCurrentUser: async () => {
      const payload = await jwt.verify(auth.value as string)

      if (!payload) {
        throw new UnauthorizedError()
      }

      return {
        userId: payload.sub,
      }
    },
  })
)
