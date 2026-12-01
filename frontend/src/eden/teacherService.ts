import eden from '~/eden/index.ts'

export type TeacherSearchFilters = {
  subject?: string
  maxPrice?: number
  minRating?: number
  cursor?: string
  limit?: number
}

export async function getTeachers(filters: TeacherSearchFilters = {}) {
  const { data, error } = await eden.api.teachers.get({
    query: {
      subject: filters.subject || undefined,
      maxPrice: filters.maxPrice,
      minRating: filters.minRating,
      cursor: filters.cursor,
      limit: filters.limit ?? 12,
    },
  })
  if (error) throw error
  if (!data || !('data' in data) || !('meta' in data)) {
    throw new Error('The teacher search response was invalid.')
  }
  return data
}

export type TeacherSearchResult = Awaited<ReturnType<typeof getTeachers>>['data'][number]

export async function getTeacherById(teacherId: string) {
  const { data, error } = await eden.api.teachers({ id: teacherId }).get()
  if (error) throw error
  if (!data || !('availabilities' in data)) {
    throw new Error('The teacher details response was invalid.')
  }
  return data
}

export async function getTeacherReviewPage(
  targetUserId: string,
  cursor?: string
) {
  const { data, error } = await eden.api.reviews.get({
    query: { targetUserId, cursor, limit: '10' },
  })
  if (error) throw error
  if (!data || !('data' in data) || !('pagination' in data)) {
    throw new Error('The teacher reviews response was invalid.')
  }
  return data
}

export type TeacherReview = Awaited<
  ReturnType<typeof getTeacherReviewPage>
>['data'][number]

export async function getTeacherAvailability(
  teacherId: string,
  startDate: string,
  endDate: string
) {
  const { data, error } = await eden.api.availabilities.get({
    query: { teacherId, startDate, endDate },
  })
  if (error) throw error
  if (!data || !('data' in data) || !Array.isArray(data.data)) {
    throw new Error('The teacher availability response was invalid.')
  }
  return data.data
}

export async function createLessonBooking(input: {
  teacherId: string
  availabilityId: string
  subjectId: string
  scheduledAt: string
}) {
  const { data, error } = await eden.api.bookings.post(input)
  if (error) throw error
  return data
}
