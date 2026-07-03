import { Elysia, t } from 'elysia'
import db from '@/db/connection'
import { subjects } from '@/db/schema'
import { eq } from 'drizzle-orm'

const subjectRoute = new Elysia({ prefix: '/subjects' })
  .get('', () => db.select().from(subjects))

  .get('/:slug', async ({ params }) => {
    const { slug } = params
    return db.select().from(subjects).where(eq(subjects.slug, slug))
  })

  .post(
    '',
    async ({ body: { name }, status }) => {
      const slug = name
        .toLowerCase()
        .replace(/[^\w\s-]+/g, '')
        .trim()
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-')
      const [createdSubject] = await db
        .insert(subjects)
        .values({ name, slug })
        .returning()
      return status(201, createdSubject)
    },
    {
      body: t.Object({
        name: t.String(),
      }),
    }
  )

  .put(
    '/:slug',
    async ({ params: { slug }, body: { name }, status }) => {
      const newSlug = name
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^\w-]+/g, '')
      const [updatedSubject] = await db
        .update(subjects)
        .set({ name, slug: newSlug })
        .where(eq(subjects.slug, slug))
        .returning()
      return status(200, updatedSubject)
    },
    {
      params: t.Object({
        slug: t.String(),
      }),
      body: t.Object({
        name: t.String(),
      }),
    }
  )

  .delete(
    '/:slug',
    async ({ params: { slug }, status }) => {
      const [deletedSubject] = await db
        .delete(subjects)
        .where(eq(subjects.slug, slug))
        .returning()
      return status(200, deletedSubject)
    },
    {
      params: t.Object({
        slug: t.String(),
      }),
    }
  )

export default subjectRoute
