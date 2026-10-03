import { Elysia, t } from 'elysia'
import { auth } from '@/http/auth'
import db from '@/db/connection'
import { reviews } from '@/db/schema'

const reviewRoute = new Elysia({ prefix: '/reviews' })
.use(auth)
  .get('', async ({ getCurrentUser }) => {
    const { userId } = await getCurrentUser()
    return await db.query.reviews.findMany({
      where: (reviews, { or, eq }) =>
        or(eq(reviews.studentId, userId), eq(reviews.teacherId, userId))
    })
  })

.post('', async ({ body, status }) => {
  if (body.rating < 1 || body.rating > 5) {
    return status(400, 'Rating must be between 1 and 5')
  }

  await db.insert(reviews).values({
    ...body
  })
}, {
  body: t.Object({
    bookingId: t.String(),
    studentId: t.String(),
    teacherId: t.String(),
    rating: t.Number(),
    comment: t.Optional(t.String())
  })
})

export default reviewRoute
