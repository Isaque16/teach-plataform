import { Elysia, NotFoundError, t, type Static } from 'elysia'
import { and, asc, count, desc, eq, gt, gte, inArray, lte } from 'drizzle-orm'
import db from '@/db/connection'
import {
  profiles,
  reviews,
  subjects,
  teacherProfiles,
  teacherSubjects,
} from '@/db/schema'
import { auth } from '@/http/auth'
import { profileFieldsSchema, resolveProfileValues } from '@/http/lib/profile'

const teacherProfileBodySchema = t.Intersect([
  profileFieldsSchema,
  t.Object({
    hourlyRate: t.Optional(
      t.Union([
        t.Number({ minimum: 0.01 }),
        t.String({ pattern: '^\\d+(?:\\.\\d{1,2})?$' }),
      ])
    ),
    bioVideoUrl: t.Optional(t.Union([t.String({ format: 'uri' }), t.Null()])),
    subjects: t.Optional(t.Array(t.String({ minLength: 1 }))),
  }),
])

type TeacherProfileBody = Static<typeof teacherProfileBodySchema>

async function saveTeacherProfile(userId: string, body: TeacherProfileBody) {
  return db.transaction(async (tx) => {
    const [existingProfile, existingTeacher] = await Promise.all([
      tx.query.profiles.findFirst({
        where: (fields, { eq }) => eq(fields.userId, userId),
      }),
      tx.query.teacherProfiles.findFirst({
        where: (fields, { eq }) => eq(fields.userId, userId),
      }),
    ])
    const profileValues = resolveProfileValues(userId, body, existingProfile)

    if (!profileValues) {
      return {
        status: 422 as const,
        body: {
          code: 'INVALID_PROFILE_NAME' as const,
          message:
            'Provide a name with each name part no longer than 100 characters.',
        },
      }
    }

    const hourlyRate =
      body.hourlyRate === undefined
        ? existingTeacher?.hourlyRate
        : String(body.hourlyRate)

    if (!hourlyRate || Number(hourlyRate) <= 0) {
      return {
        status: 422 as const,
        body: {
          code: 'HOURLY_RATE_REQUIRED' as const,
          message:
            'Provide a positive hourly rate to create your teacher profile.',
        },
      }
    }

    let selectedSubjects:
      { id: string; name: string; slug: string }[] | undefined
    if (body.subjects !== undefined) {
      const requestedSlugs = [...new Set(body.subjects)]
      selectedSubjects =
        requestedSlugs.length === 0
          ? []
          : await tx
              .select({
                id: subjects.id,
                name: subjects.name,
                slug: subjects.slug,
              })
              .from(subjects)
              .where(inArray(subjects.slug, requestedSlugs))

      const existingSlugs = new Set(
        selectedSubjects.map((subject) => subject.slug)
      )
      const unknownSlugs = requestedSlugs.filter(
        (slug) => !existingSlugs.has(slug)
      )
      if (unknownSlugs.length > 0) {
        return {
          status: 422 as const,
          body: {
            code: 'INVALID_SUBJECTS' as const,
            message: 'One or more selected subjects do not exist.',
            subjects: unknownSlugs,
          },
        }
      }
    }

    const [profile] = await tx
      .insert(profiles)
      .values(profileValues)
      .onConflictDoUpdate({
        target: profiles.userId,
        set: {
          firstName: profileValues.firstName,
          lastName: profileValues.lastName,
          avatarUrl: profileValues.avatarUrl,
          country: profileValues.country,
          timezone: profileValues.timezone,
          bio: profileValues.bio,
        },
      })
      .returning()

    const [teacher] = await tx
      .insert(teacherProfiles)
      .values({
        userId,
        hourlyRate,
        bioVideoUrl:
          body.bioVideoUrl === undefined
            ? (existingTeacher?.bioVideoUrl ?? null)
            : body.bioVideoUrl,
      })
      .onConflictDoUpdate({
        target: teacherProfiles.userId,
        set: {
          hourlyRate,
          ...(body.bioVideoUrl !== undefined
            ? { bioVideoUrl: body.bioVideoUrl }
            : {}),
        },
      })
      .returning()

    if (selectedSubjects !== undefined) {
      await tx
        .delete(teacherSubjects)
        .where(eq(teacherSubjects.teacherId, userId))

      if (selectedSubjects.length > 0) {
        await tx.insert(teacherSubjects).values(
          selectedSubjects.map((subject) => ({
            teacherId: userId,
            subjectId: subject.id,
          }))
        )
      }
    }

    return {
      status: (existingTeacher ? 200 : 201) as 200 | 201,
      body: { data: { profile, teacher, subjects: selectedSubjects } },
    }
  })
}

const teachersRoute = new Elysia({ prefix: '/teachers' })
  .use(auth)
  .onError(({ code, status, params }) => {
    if (code === 'NOT_FOUND') {
      return status(404, { message: `Teacher with ID ${params.id} not found` })
    }
  })

  .get(
    '',
    async ({ query: { cursor, limit, subject, maxPrice, minRating } }) => {
      const pageLimit = limit ?? 10
      let subjectId: string | undefined

      if (subject) {
        const foundSubject = await db.query.subjects.findFirst({
          where: (subjects, { eq }) => eq(subjects.slug, subject),
          columns: { id: true },
        })

        if (!foundSubject) {
          return {
            data: [],
            meta: { nextCursor: null, hasNextPage: false },
          }
        }

        subjectId = foundSubject.id
      }

      const teachers = await db.query.teacherProfiles.findMany({
        where: and(
          cursor ? gt(teacherProfiles.id, cursor) : undefined,
          maxPrice !== undefined
            ? lte(teacherProfiles.hourlyRate, maxPrice.toFixed(2))
            : undefined,
          minRating !== undefined
            ? gte(teacherProfiles.averageRating, minRating.toFixed(2))
            : undefined,
          subjectId
            ? inArray(
                teacherProfiles.userId,
                db
                  .select({ teacherId: teacherSubjects.teacherId })
                  .from(teacherSubjects)
                  .where(eq(teacherSubjects.subjectId, subjectId))
              )
            : undefined
        ),
        orderBy: asc(teacherProfiles.id),
        limit: pageLimit + 1,
        with: {
          user: {
            with: { profile: true },
          },
          subjects: { with: { subject: true } },
        },
      })

      const hasNextPage = teachers.length > pageLimit
      const page = hasNextPage ? teachers.slice(0, pageLimit) : teachers
      const userIds = page.map((teacher) => teacher.userId)
      const reviewCounts =
        userIds.length > 0
          ? await db
              .select({ teacherId: reviews.teacherId, count: count() })
              .from(reviews)
              .where(inArray(reviews.teacherId, userIds))
              .groupBy(reviews.teacherId)
          : []
      const reviewCountByTeacher = new Map(
        reviewCounts.map((entry) => [entry.teacherId, entry.count])
      )

      const result = page.map((teacher) => ({
        id: teacher.id,
        userId: teacher.userId,
        firstName: teacher.user.profile?.firstName,
        lastName: teacher.user.profile?.lastName,
        name: [teacher.user.profile?.firstName, teacher.user.profile?.lastName]
          .filter(Boolean)
          .join(' '),
        avatarUrl: teacher.user.profile?.avatarUrl,
        bio: teacher.user.profile?.bio,
        hourlyRate: teacher.hourlyRate,
        rating:
          teacher.averageRating === null ? null : Number(teacher.averageRating),
        averageRating: teacher.averageRating,
        reviewCount: reviewCountByTeacher.get(teacher.userId) ?? 0,
        subjects: teacher.subjects.map(({ subject: item }) => ({
          id: item.id,
          name: item.name,
          slug: item.slug,
        })),
      }))

      return {
        data: result,
        meta: {
          nextCursor: hasNextPage ? page[page.length - 1].id : null,
          hasNextPage,
        },
      }
    },
    {
      query: t.Object({
        limit: t.Optional(t.Numeric({ default: 10, minimum: 1, maximum: 100 })),
        cursor: t.Optional(t.String({ minLength: 1 })),
        subject: t.Optional(t.String()),
        maxPrice: t.Optional(t.Numeric({ minimum: 0 })),
        minRating: t.Optional(t.Numeric({ minimum: 0, maximum: 5 })),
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
          availabilities: true,
        },
      })

      if (!teacher) {
        throw new NotFoundError()
      }

      const teacherReviews = await db.query.reviews.findMany({
        where: eq(reviews.targetUserId, teacher.userId),
        orderBy: [desc(reviews.createdAt)],
        with: {
          reviewerProfile: {
            columns: {
              firstName: true,
              lastName: true,
              avatarUrl: true,
            },
          },
        },
      })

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
        name: [teacher.user.profile?.firstName, teacher.user.profile?.lastName]
          .filter(Boolean)
          .join(' '),
        avatar: teacher.user.profile?.avatarUrl,
        rating:
          teacher.averageRating === null ? null : Number(teacher.averageRating),
        averageRating: teacher.averageRating,
        reviewCount: teacherReviews.length,
        subjects: teacher.subjects.map((ts) => ({
          id: ts.subject.id,
          name: ts.subject.name,
          slug: ts.subject.slug,
        })),
        reviews: teacherReviews.map((rev) => ({
          id: rev.id,
          rating: rev.rating,
          comment: rev.comment,
          createdAt: rev.createdAt,
          student: rev.reviewerProfile,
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
    async ({ body, user, status }) => {
      if (user.role !== 'teacher') {
        return status(403, {
          code: 'FORBIDDEN' as const,
          message: 'Only teachers can create or update a teacher profile.',
        })
      }

      const result = await saveTeacherProfile(user.id, body)
      return status(result.status, result.body)
    },
    { body: teacherProfileBodySchema, auth: true }
  )

  .put(
    '',
    async ({ body, user, status }) => {
      if (user.role !== 'teacher') {
        return status(403, {
          code: 'FORBIDDEN' as const,
          message: 'Only teachers can create or update a teacher profile.',
        })
      }

      const result = await saveTeacherProfile(user.id, body)
      return status(result.status, result.body)
    },
    { body: teacherProfileBodySchema, auth: true }
  )

  .put(
    '/:id',
    async ({ params, body, user, status }) => {
      if (user.role !== 'teacher') {
        return status(403, {
          code: 'FORBIDDEN' as const,
          message: 'Only teachers can update a teacher profile.',
        })
      }

      const teacher = await db.query.teacherProfiles.findFirst({
        where: (fields, { and, eq }) =>
          and(eq(fields.id, params.id), eq(fields.userId, user.id)),
      })

      if (!teacher) {
        throw new NotFoundError()
      }

      const result = await saveTeacherProfile(user.id, body)
      return status(result.status, result.body)
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: teacherProfileBodySchema,
      auth: true,
    }
  )

  .delete(
    '/:id',
    async ({ params, user, status }) => {
      if (user.role !== 'teacher') {
        return status(403, {
          code: 'FORBIDDEN' as const,
          message: 'Only teachers can delete a teacher profile.',
        })
      }

      const [deletedTeacher] = await db
        .delete(teacherProfiles)
        .where(
          and(
            eq(teacherProfiles.id, params.id),
            eq(teacherProfiles.userId, user.id)
          )
        )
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
      auth: true,
    }
  )

export default teachersRoute
