import eden from '../client.ts'

export async function createReview(input: {
  targetUserId: string
  bookingId: string
  rating: number
  comment?: string
}) {
  const { data, error } = await eden.api.reviews.post(input)
  if (error) throw error
  return data
}
