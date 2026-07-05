import Elysia, { NotFoundError, t } from 'elysia'
import { auth } from '../auth'
import dayjs from 'dayjs'
import { authLinks } from '@/db/schema'
import { eq } from 'drizzle-orm'
import db from '@/db/connection'

const authenticateFromLink = new Elysia().use(auth).get(
  '/auth-links/authenticate',
  async ({ query, signUser, redirect }) => {
    const { code } = query

    const authLinkFromCode = await db.query.authLinks.findFirst({
      where: (fields, { eq }) => eq(fields.code, code),
    })

    if (!authLinkFromCode) {
      throw new NotFoundError('Auth link not found, please generate a new one.')
    }

    const daysSinceAuthLinkWasCreated = dayjs().diff(
      authLinkFromCode.createdAt,
      'days'
    )

    if (daysSinceAuthLinkWasCreated > 7) {
      throw new Error('Auth link expired, please generate a new one.')
    }

    await signUser({
      sub: authLinkFromCode.userId,
    })

    await db.delete(authLinks).where(eq(authLinks.code, code))

    redirect('/')
  },
  {
    query: t.Object({
      code: t.String(),
      redirect: t.String(),
    }),
  }
)

export default authenticateFromLink
