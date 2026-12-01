import { t, type Static } from 'elysia'

export const profileFieldsSchema = t.Object({
  name: t.Optional(t.String({ minLength: 1, maxLength: 201 })),
  firstName: t.Optional(t.String({ minLength: 1, maxLength: 100 })),
  lastName: t.Optional(t.String({ maxLength: 100 })),
  country: t.Optional(t.Union([t.String({ maxLength: 100 }), t.Null()])),
  timezone: t.Optional(t.String({ minLength: 1, maxLength: 100 })),
  bio: t.Optional(t.Union([t.String({ maxLength: 2000 }), t.Null()])),
  avatar: t.Optional(t.Union([t.String({ format: 'uri' }), t.Null()])),
  avatarUrl: t.Optional(t.Union([t.String({ format: 'uri' }), t.Null()])),
})

export type ProfileFields = Static<typeof profileFieldsSchema>

interface ExistingProfile {
  firstName: string
  lastName: string
  avatarUrl: string | null
  country: string | null
  timezone: string
  bio: string | null
}

export function resolveProfileValues(
  userId: string,
  body: ProfileFields,
  existing?: ExistingProfile
) {
  const nameParts = body.name?.trim().split(/\s+/).filter(Boolean)
  const firstName =
    body.firstName?.trim() || nameParts?.[0] || existing?.firstName

  if (!firstName) return null

  const lastName =
    body.lastName ??
    (nameParts
      ? nameParts.length > 1
        ? nameParts.slice(1).join(' ')
        : ''
      : (existing?.lastName ?? ''))

  if (firstName.length > 100 || lastName.length > 100) return null

  return {
    userId,
    firstName,
    lastName,
    avatarUrl:
      body.avatarUrl !== undefined
        ? body.avatarUrl
        : body.avatar !== undefined
          ? body.avatar
          : (existing?.avatarUrl ?? null),
    country:
      body.country !== undefined ? body.country : (existing?.country ?? null),
    timezone: body.timezone ?? existing?.timezone ?? 'UTC',
    bio: body.bio !== undefined ? body.bio : (existing?.bio ?? null),
  }
}
