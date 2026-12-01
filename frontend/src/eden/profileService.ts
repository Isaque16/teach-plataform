import eden from './client'

export async function getProfile() {
  const { data, error } = await eden.api.profile.get()
  if (error) throw error
  if (!data || !('profile' in data)) {
    throw new Error('The profile response was invalid.')
  }
  return data
}

export async function getPlans() {
  const { data, error } = await eden.api.plans.get()
  if (error) throw error
  return data ?? []
}

export async function getSubjects() {
  const { data, error } = await eden.api.subjects.get()
  if (error) throw error
  return data ?? []
}

export async function getBookings() {
  const { data, error } = await eden.api.bookings.get({
    query: { limit: '20' },
  })
  if (error) throw error
  if (!data || !('data' in data) || !Array.isArray(data.data)) {
    throw new Error('The bookings response was invalid.')
  }
  return data
}

export async function getReviews(targetUserId: string) {
  const { data, error } = await eden.api.reviews.get({
    query: { targetUserId, limit: '20' },
  })
  if (error) throw error
  if (!data || !('data' in data) || !Array.isArray(data.data)) {
    throw new Error('The reviews response was invalid.')
  }
  return data
}

export async function getTeacherDetails(teacherId: string) {
  const { data, error } = await eden.api.teachers({ id: teacherId }).get()
  if (error) throw error
  if (!data || !('availabilities' in data)) {
    throw new Error('The teacher profile response was invalid.')
  }
  return data
}

type StudentProfileInput = {
  name: string
  bio: string | null
  avatar: string | null
  country: string | null
  timezone: string
  planId?: string
}

export async function createStudentProfile(input: StudentProfileInput) {
  const { data, error } = await eden.api.profile.post(input)
  if (error) throw error
  return data
}

export async function updateStudentProfile(
  input: Omit<StudentProfileInput, 'planId'>
) {
  const { data, error } = await eden.api.profile.put(input)
  if (error) throw error
  return data
}

export async function updateStudentPlan(userId: string, planId: string) {
  const { data, error } = await eden.api.students({ id: userId }).plan.put({
    planId,
  })
  if (error) throw error
  return data
}

type TeacherProfileInput = {
  name: string
  bio: string | null
  avatar: string | null
  country: string | null
  timezone: string
  hourlyRate: number
  subjects: string[]
}

export async function createTeacherProfile(input: TeacherProfileInput) {
  const { data, error } = await eden.api.teachers.post(input)
  if (error) throw error
  return data
}

export async function updateTeacherProfile(input: TeacherProfileInput) {
  const { data, error } = await eden.api.teachers.put(input)
  if (error) throw error
  return data
}

export type AvailabilityInput = {
  teacherId: string
  dayOfWeek: number
  startTime: string
  endTime: string
}

export async function createAvailability(input: AvailabilityInput) {
  const { data, error } = await eden.api.availabilities.post(input)
  if (error) throw error
  return data
}

export async function updateAvailability(
  availabilityId: string,
  input: AvailabilityInput
) {
  const { data, error } = await eden.api
    .availabilities({ id: availabilityId })
    .put(input)
  if (error) throw error
  return data
}

export async function deleteAvailability(availabilityId: string) {
  const { data, error } = await eden.api
    .availabilities({ id: availabilityId })
    .delete()
  if (error) throw error
  return data
}
