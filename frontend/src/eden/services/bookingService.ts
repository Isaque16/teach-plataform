import eden from '../client.ts'

export async function getBookingsPage(cursor?: string) {
  const { data, error } = await eden.api.bookings.get({
    query: { limit: '20', cursor },
  })
  if (error) throw error
  if (!data || !('data' in data) || !('pagination' in data)) {
    throw new Error('The bookings response was invalid.')
  }
  return data
}

export type Booking = Awaited<ReturnType<typeof getBookingsPage>>['data'][number]

export async function cancelBooking(bookingId: string) {
  const { data, error } = await eden.api
    .bookings({ id: bookingId })
    .cancel.patch()
  if (error) throw error
  return data
}

export async function confirmBooking(bookingId: string) {
  const { data, error } = await eden.api
    .bookings({ id: bookingId })
    .confirm.patch()
  if (error) throw error
  return data
}
