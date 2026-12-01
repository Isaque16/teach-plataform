import Elysia from 'elysia'
import { auth } from '../auth'
import db from '@/db/connection'

const profileRoute = new Elysia({ prefix: '/profile' }).use(auth).get(
  '',
  async ({ user }) => {
    const currentUser = await db.query.users.findFirst({
      where: (fields, { eq }) => eq(fields.id, user.id),
      with: {
        profile: { with: { plan: true } },
        teacherProfile: {
          with: {
            subjects: { with: { subject: true } },
          },
        },
      },
    })

    if (!currentUser) {
      return {
        id: user.id,
        email: user.email,
        type: user.role,
        profile: null,
        plan: null,
        teacherProfile: null,
      }
    }

    const profile = currentUser.profile
      ? {
          id: currentUser.profile.id,
          firstName: currentUser.profile.firstName,
          lastName: currentUser.profile.lastName,
          name: [currentUser.profile.firstName, currentUser.profile.lastName]
            .filter(Boolean)
            .join(' '),
          bio: currentUser.profile.bio,
          avatar: currentUser.profile.avatarUrl,
          country: currentUser.profile.country,
          timezone: currentUser.profile.timezone,
        }
      : null

    const teacherProfile = currentUser.teacherProfile
      ? {
          id: currentUser.teacherProfile.id,
          hourlyRate: currentUser.teacherProfile.hourlyRate,
          bioVideoUrl: currentUser.teacherProfile.bioVideoUrl,
          isVerified: currentUser.teacherProfile.isVerified,
          averageRating: currentUser.teacherProfile.averageRating,
          subjects: currentUser.teacherProfile.subjects.map(({ subject }) => ({
            id: subject.id,
            name: subject.name,
            slug: subject.slug,
          })),
        }
      : null

    return {
      id: currentUser.id,
      email: currentUser.email,
      type: currentUser.role,
      createdAt: currentUser.createdAt,
      profile,
      plan: currentUser.profile?.plan
        ? {
            ...currentUser.profile.plan,
            name: currentUser.profile.plan.title,
          }
        : null,
      teacherProfile,
    }
  },
  { auth: true }
)

const currentUserRoute = new Elysia({ prefix: '/me' })
  .use(auth)
  .get('', ({ user }) => user, { auth: true })

export const getProfile = new Elysia().use(profileRoute).use(currentUserRoute)
