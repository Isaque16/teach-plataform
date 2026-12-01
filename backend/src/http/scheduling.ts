const SLOT_DURATION_MINUTES = 60

export function getZonedParts(date: Date, timeZone: string) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date)
    const values = Object.fromEntries(
      parts.map(({ type, value }) => [type, value])
    )

    return {
      year: Number(values.year),
      month: Number(values.month),
      day: Number(values.day),
      hour: Number(values.hour),
      minute: Number(values.minute),
      weekday: values.weekday,
    }
  } catch (error) {
    if (error instanceof RangeError) return null
    throw error
  }
}

export function zonedDateTimeToUtc(
  date: string,
  time: string,
  timeZone: string
): Date | null {
  const [year, month, day] = date.split('-').map(Number)
  const [hour, minute] = time.split(':').map(Number)
  const localAsUtc = Date.UTC(year, month - 1, day, hour, minute)
  let timestamp = localAsUtc

  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      const actual = getZonedParts(new Date(timestamp), timeZone)
      if (!actual) return null
      const representedAsUtc = Date.UTC(
        actual.year,
        actual.month - 1,
        actual.day,
        actual.hour,
        actual.minute
      )
      const adjustment = localAsUtc - representedAsUtc
      timestamp += adjustment
      if (adjustment === 0) break
    }

    const result = new Date(timestamp)
    const parts = getZonedParts(result, timeZone)
    if (!parts) return null
    if (
      parts.year !== year ||
      parts.month !== month ||
      parts.day !== day ||
      parts.hour !== hour ||
      parts.minute !== minute
    ) {
      return null
    }

    return result
  } catch (error) {
    if (error instanceof RangeError) return null
    throw error
  }
}

export function getWeekdayNumber(weekday: string) {
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(weekday)
}

export function getSlotDurationMinutes() {
  return SLOT_DURATION_MINUTES
}

export function isValidIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  )
}
