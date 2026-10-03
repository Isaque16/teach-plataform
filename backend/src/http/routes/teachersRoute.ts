import { Elysia, NotFoundError, t } from 'elysia'
import db from '@/db/connection'
import { eq } from 'drizzle-orm'
import { teacherProfiles } from '@/db/schema'
import { buildCursorResponse, getCursorPagination } from '@/http/pagination'

const teachersRoute = new Elysia({ prefix: '/teachers' })
  .onError(({ code, status, params }) => {
    if (code === 'NOT_FOUND') {
      return status(404, { message: `Teacher with ID ${params.id} not found` })
    }
  })

  .get(
    '',
    async ({ query: { cursor, subject, maxPrice } }) => {
      const pagination = getCursorPagination(cursor, teacherProfiles.id)
      let targetSubjectId: string | undefined = undefined

      if (subject) {
        const foundSubject = await db.query.subjects.findFirst({
          where: (subjects, { eq }) => eq(subjects.slug, subject),
          columns: { id: true },
        })

        if (!foundSubject) {
          return buildCursorResponse([])
        }

        targetSubjectId = foundSubject.id
      }

      const teachers = await db.query.teacherProfiles.findMany({
        ...pagination,
        where: (teacher, { and, lte }) => {
          const conditions = []
          if (maxPrice)
            conditions.push(lte(teacher.hourlyRate, maxPrice.toString()))
          return and(...conditions)
        },
        with: {
          user: {
            with: { profile: true },
          },
          subjects: {
            where: (ts, { eq }) =>
              targetSubjectId ? eq(ts.subjectId, targetSubjectId) : undefined,
            with: { subject: true },
          },
          availabilities: true,
        },
      })

      const filteredTeachers = subject
        ? teachers.filter((t) => t.subjects.length > 0)
        : teachers

      const result = filteredTeachers.map((t) => ({
        id: t.id,
        userId: t.userId,
        firstName: t.user.profile?.firstName,
        lastName: t.user.profile?.lastName,
        avatarUrl: t.user.profile?.avatarUrl,
        bio: t.user.profile?.bio,
        hourlyRate: t.hourlyRate,
        averageRating: t.averageRating,
        availabilities: t.availabilities,
      }))

      return buildCursorResponse(result)
    },
    {
      query: t.Object({
        limit: t.Numeric({ default: 10, minimum: 1, maximum: 100 }),
        cursor: t.Optional(t.Numeric()),
        subject: t.Optional(t.String()),
        maxPrice: t.Optional(t.Numeric()),
      }),
    }
  )

  .get(
    '/:id',
    async ({ params: { id: teacherId } }) => {
      const teacher = await db.query.teacherProfiles.findFirst({
        where: eq(teacherProfiles.id, teacherId),
        with: {
          user: {
            with: {
              profile: true,
            },
          },
          subjects: {
            with: {
              subject: true,
            },
          },
          reviews: {
            with: {
              studentProfile: {
                columns: {
                  firstName: true,
                  lastName: true,
                  avatarUrl: true,
                },
              },
            },
          },
          availabilities: true,
        },
      })

      if (!teacher) {
        throw new NotFoundError()
      }

      return {
        id: teacher.id,
        userId: teacher.userId,
        firstName: teacher.user.profile?.firstName,
        lastName: teacher.user.profile?.lastName,
        avatarUrl: teacher.user.profile?.avatarUrl,
        bio: teacher.user.profile?.bio,
        timezone: teacher.user.profile?.timezone,
        hourlyRate: teacher.hourlyRate,
        bioVideoUrl: teacher.bioVideoUrl,
        averageRating: teacher.averageRating,
        subjects: teacher.subjects.map((ts) => ({
          id: ts.subject.id,
          name: ts.subject.name,
          slug: ts.subject.slug,
        })),
        reviews: teacher.reviews.map((rev) => ({
          id: rev.id,
          rating: rev.rating,
          comment: rev.comment,
          createdAt: rev.createdAt,
          student: rev.studentProfile,
        })),
        availabilities: teacher.availabilities,
      }
    },
    {
      params: t.Object({
        id: t.String(),
      }),
    }
  )

  .post(
    '',
    async ({ body, status }) => {
      try {
        const [newTeacher] = await db
          .insert(teacherProfiles)
          .values({
            userId: body.userId,
            hourlyRate: body.hourlyRate.toString(),
            bioVideoUrl: body.bioVideoUrl,
          })
          .returning()

        return status(201, {
          message: 'Teacher profile created successfully',
          data: newTeacher,
        })
      } catch {
        return status(400, {
          message:
            'Error trying to create teacher profile. Please check the provided data.',
        })
      }
    },
    {
      body: t.Object({
        userId: t.String(),
        hourlyRate: t.Number(),
        bioVideoUrl: t.Optional(t.String()),
      }),
    }
  )

  .put(
    '/:id',
    async ({ params, body, status }) => {
      const [updatedTeacher] = await db
        .update(teacherProfiles)
        .set({
          hourlyRate: body.hourlyRate ? body.hourlyRate.toString() : undefined,
          bioVideoUrl: body.bioVideoUrl,
        })
        .where(eq(teacherProfiles.id, params.id))
        .returning()

      if (!updatedTeacher) {
        throw new NotFoundError()
      }

      return status(200, {
        message: 'Teacher updated successfully',
        data: updatedTeacher,
      })
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        hourlyRate: t.Optional(t.Number()),
        bioVideoUrl: t.Optional(t.String()),
      }),
    }
  )

  .delete(
    '/:id',
    async ({ params, status }) => {
      const [deletedTeacher] = await db
        .delete(teacherProfiles)
        .where(eq(teacherProfiles.id, params.id))
        .returning()

      if (!deletedTeacher) {
        throw new NotFoundError()
      }

      return status(200, {
        message: 'Teacher deleted successfully',
        data: deletedTeacher,
      })
    },
    {
      params: t.Object({
        id: t.String(),
      }),
    }
  )

export default teachersRoute
