import { Elysia, NotFoundError, t } from 'elysia'
import db from '@/db/connection'
import { subjects } from '@/db/schema'
import { eq } from 'drizzle-orm'

const subjectRoute = new Elysia({ prefix: '/subjects' })
  .onError(({ code, status, params }) => {
    if (code == 'NOT_FOUND') {
      return status(404, {
        message: `Subject with slug ${params.slug} not found`,
      })
    }
  })

  .get('', () =>
    db
      .select({
        name: subjects.name,
        slug: subjects.slug,
      })
      .from(subjects)
  )

  .get(
    '/:slug',
    async ({ params: { slug }, status }) => {
      const subject = await db.query.subjects.findFirst({
        where: (field, { eq }) => eq(field.slug, slug)
      })

      if (!subject) {
        throw new NotFoundError()
      }

      return status(200, subject)
    },
    {
      params: t.Object({
        slug: t.String(),
      }),
    }
  )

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
      return status(201, {
        message: 'Subject created successfully',
        data: createdSubject,
      })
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

      if (!updatedSubject) {
        throw new NotFoundError()
      }

      return status(200, {
        message: 'Subject updated successfully',
        data: updatedSubject,
      })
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

      if (!deletedSubject) {
        throw new NotFoundError()
      }

      return status(200, {
        message: 'Subject deleted successfully',
        data: deletedSubject,
      })
    },
    {
      params: t.Object({
        slug: t.String(),
      }),
    }
  )

export default subjectRoute
