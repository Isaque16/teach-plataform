import Elysia from 'elysia'
import { auth } from '../auth'
import { UnauthorizedError } from '../errors/unauthorizedError'
import db from '@/db/connection'

export const getProfile = new Elysia({ prefix: '/me' })
  .use(auth)
  .get('', async ({ getCurrentUser }) => {
    const { userId } = await getCurrentUser()

    const user = await db.query.users.findFirst({
      where(fields, { eq }) {
        return eq(fields.id, userId)
      },
    })

    if (!user) {
      throw new UnauthorizedError('Not authenticated. Please login first.')
    }

    return user
  })
