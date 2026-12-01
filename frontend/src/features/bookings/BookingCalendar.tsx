import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useLocation } from 'react-router-dom'
import { CalendarDays, Clock } from 'lucide-react'

import { Calendar } from '~/components/ui/calendar'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog'
import { useAuth } from '~/features/auth/AuthContext'
import { getApiErrorMessage } from '~/eden/services/authService.ts'
import {
  createLessonBooking,
  getTeacherAvailability,
} from '~/eden/services/teacherService.ts'

type BookingCalendarProps = {
  teacherId: string
  hourlyRate: number | string
  subjects: { id: string; name: string }[]
  timeZone: string
}

type AvailabilitySlot = {
  availabilityId: string
  teacherId: string
  startAt: string
  endAt: string
}

function dateKeyInTimezone(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  return `${values.year}-${values.month}-${values.day}`
}

function dateKeyInLocalTime(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function dateFromKey(date: string) {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year, month - 1, day, 12)
}

function formatSlotTime(value: string, timeZone: string) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value))
}

function getDateRange(timeZone: string) {
  try {
    const startDate = dateKeyInTimezone(new Date(), timeZone)
    const end = new Date(`${startDate}T00:00:00.000Z`)
    end.setUTCDate(end.getUTCDate() + 29)
    return { startDate, endDate: end.toISOString().slice(0, 10) }
  } catch (error) {
    if (error instanceof RangeError) return null
    throw error
  }
}

export default function BookingCalendar({
  teacherId,
  hourlyRate,
  subjects,
  timeZone,
}: BookingCalendarProps) {
  const location = useLocation()
  const { user, isLoading: isAuthLoading } = useAuth()
  const queryClient = useQueryClient()
  const [selectedDate, setSelectedDate] = useState('')
  const [selectedSlot, setSelectedSlot] = useState<AvailabilitySlot | null>(null)
  const [selectedSubject, setSelectedSubject] = useState('')
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isBooking, setIsBooking] = useState(false)
  const [bookingError, setBookingError] = useState<string | null>(null)
  const [bookingSuccess, setBookingSuccess] = useState(false)

  const range = useMemo(() => getDateRange(timeZone), [timeZone])
  const availabilityQuery = useQuery({
    queryKey: [
      'teacher-availability',
      teacherId,
      range?.startDate,
      range?.endDate,
    ],
    queryFn: () => {
      if (!range) throw new Error('The teacher timezone is invalid.')
      return getTeacherAvailability(
        teacherId,
        range.startDate,
        range.endDate
      )
    },
    enabled: Boolean(range),
  })

  const slots = (availabilityQuery.data ?? []) as AvailabilitySlot[]
  const slotsByDate = useMemo(() => {
    const groups = new Map<string, AvailabilitySlot[]>()
    for (const slot of slots) {
      const key = dateKeyInTimezone(new Date(slot.startAt), timeZone)
      groups.set(key, [...(groups.get(key) ?? []), slot])
    }
    return groups
  }, [slots, timeZone])
  const availableDates = useMemo(
    () => [...slotsByDate.keys()].map(dateFromKey),
    [slotsByDate]
  )

  async function submitBooking() {
    if (!selectedSlot || !selectedSubject || user?.role !== 'student') return

    setBookingError(null)
    setIsBooking(true)
    try {
      await createLessonBooking({
        teacherId,
        availabilityId: selectedSlot.availabilityId,
        subjectId: selectedSubject,
        scheduledAt: selectedSlot.startAt,
      })
      setIsDialogOpen(false)
      setSelectedSlot(null)
      setSelectedSubject('')
      setBookingSuccess(true)
      await queryClient.invalidateQueries({
        queryKey: ['teacher-availability', teacherId],
      })
      await queryClient.invalidateQueries({ queryKey: ['bookings'] })
    } catch (error) {
      setBookingError(
        getApiErrorMessage(error, 'Could not book this lesson. Please try again.')
      )
    } finally {
      setIsBooking(false)
    }
  }

  function chooseDate(date: Date | undefined) {
    if (!date) return
    const dateKey = dateKeyInLocalTime(date)
    setSelectedDate(dateKey)
    setSelectedSlot(null)
    setBookingError(null)
  }

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
      <div className="mb-6">
        <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-strong">
          Schedule a lesson
        </p>
        <h2 className="mt-2 font-title text-2xl text-dark-blue">
          Choose an available time
        </h2>
        <p className="mt-2 text-sm text-blue-gray">
          Times shown in {timeZone}. Each lesson is 60 minutes.
        </p>
      </div>

      {range && availabilityQuery.isPending && (
        <p className="text-blue-gray">Checking upcoming availability…</p>
      )}
      {!range && (
        <p role="alert" className="text-red-700">
          This teacher’s timezone is invalid, so available lesson times can’t be
          displayed.
        </p>
      )}
      {availabilityQuery.isError && (
        <div role="alert" className="text-red-700">
          Could not load availability.{' '}
          <button
            type="button"
            onClick={() => void availabilityQuery.refetch()}
            className="font-semibold underline"
          >
            Try again
          </button>
        </div>
      )}
      {!availabilityQuery.isPending &&
        !availabilityQuery.isError &&
        slots.length === 0 && (
          <p className="rounded-2xl bg-slate-50 p-5 text-blue-gray">
            No available lesson times in the next 30 days.
          </p>
        )}

      {slots.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-[minmax(280px,0.9fr)_minmax(0,1.1fr)]">
          <div>
            <Calendar
              mode="single"
              selected={selectedDate ? dateFromKey(selectedDate) : undefined}
              onSelect={chooseDate}
              disabled={(date) => {
                if (!range) return true
                const key = dateKeyInLocalTime(date)
                return (
                  !slotsByDate.has(key) ||
                  key < range.startDate ||
                  key > range.endDate
                )
              }}
              modifiers={{ hasSlots: availableDates }}
              modifiersClassNames={{
                hasSlots: 'font-semibold text-orange-strong',
              }}
              className="mx-auto rounded-2xl border border-slate-100"
            />
            <p className="mt-3 flex items-center justify-center gap-2 text-xs text-blue-gray">
              <span className="size-2 rounded-full bg-orange-strong" />
              Dates with available lessons
            </p>
          </div>

          <div className="min-h-64 rounded-2xl bg-slate-50 p-5">
            {selectedDate ? (
              <>
                <h3 className="font-title text-lg text-dark-blue">
                  {new Intl.DateTimeFormat(undefined, {
                    dateStyle: 'full',
                  }).format(dateFromKey(selectedDate))}
                </h3>
                <p className="mt-1 text-sm text-blue-gray">
                  Select a time to continue.
                </p>
                <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {(slotsByDate.get(selectedDate) ?? []).map((slot) => {
                    const isSelected = selectedSlot?.startAt === slot.startAt
                    return (
                      <button
                        type="button"
                        key={slot.startAt}
                        aria-pressed={isSelected}
                        onClick={() => {
                          setSelectedSlot(slot)
                          setBookingSuccess(false)
                          setBookingError(null)
                        }}
                        className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors ${
                          isSelected
                            ? 'border-orange-strong bg-orange-strong text-white'
                            : 'border-slate-200 bg-white text-dark-blue hover:border-orange-strong'
                        }`}
                      >
                        <Clock size={15} aria-hidden="true" />
                        {formatSlotTime(slot.startAt, timeZone)}
                      </button>
                    )
                  })}
                </div>
                {selectedSlot && (
                  <div className="mt-6 border-t border-slate-200 pt-5">
                    <p className="font-semibold text-dark-blue">
                      ${Number(hourlyRate).toFixed(2)}
                      <span className="ml-1 text-sm font-normal text-blue-gray">
                        per lesson
                      </span>
                    </p>
                    {isAuthLoading ? (
                      <p className="mt-4 text-sm text-blue-gray">
                        Checking your account…
                      </p>
                    ) : user?.role === 'student' ? (
                      <button
                        type="button"
                        onClick={() => setIsDialogOpen(true)}
                        className="mt-4 rounded-xl bg-orange-strong px-5 py-3 font-semibold text-white transition-colors hover:bg-orange-700"
                      >
                        Book this lesson
                      </button>
                    ) : user ? (
                      <p className="mt-4 text-sm text-blue-gray">
                        Only student accounts can book lessons.
                      </p>
                    ) : (
                      <Link
                        to="/login"
                        state={{ from: location }}
                        className="mt-4 inline-flex rounded-xl bg-orange-strong px-5 py-3 font-semibold text-white transition-colors hover:bg-orange-700"
                      >
                        Sign in to book
                      </Link>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div className="flex h-full min-h-56 flex-col items-center justify-center text-center">
                <CalendarDays
                  aria-hidden="true"
                  className="size-8 text-orange-strong"
                />
                <p className="mt-3 font-semibold text-dark-blue">
                  Select a highlighted date
                </p>
                <p className="mt-1 text-sm text-blue-gray">
                  Available lesson times will appear here.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {bookingSuccess && (
        <p role="status" className="mt-5 font-semibold text-green-700">
          Lesson requested successfully. You can view it in your bookings.
        </p>
      )}

      <Dialog
        open={isDialogOpen}
        onOpenChange={(open) => {
          setIsDialogOpen(open)
          if (!open) setBookingError(null)
        }}
      >
        <DialogContent className="max-w-lg rounded-3xl">
          <DialogHeader>
            <DialogTitle className="font-title text-2xl text-dark-blue">
              Confirm your lesson
            </DialogTitle>
            <DialogDescription>
              Review the lesson details before sending your booking request.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 rounded-2xl bg-slate-50 p-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-blue-gray">
                Date and time
              </p>
              <p className="mt-1 font-semibold text-dark-blue">
                {selectedSlot &&
                  `${new Intl.DateTimeFormat(undefined, {
                    dateStyle: 'full',
                    timeZone,
                  }).format(new Date(selectedSlot.startAt))} · ${formatSlotTime(
                    selectedSlot.startAt,
                    timeZone
                  )}`}
              </p>
            </div>
            <label className="flex flex-col gap-2 text-sm font-semibold text-dark-blue">
              Subject
              <select
                value={selectedSubject}
                onChange={(event) => setSelectedSubject(event.target.value)}
                className="h-11 rounded-xl border border-slate-200 bg-white px-3 font-normal"
              >
                <option value="">Choose a subject</option>
                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
              </select>
            </label>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-blue-gray">
                Total
              </p>
              <p className="mt-1 text-xl font-bold text-orange-strong">
                ${Number(hourlyRate).toFixed(2)}
              </p>
            </div>
          </div>

          {bookingError && (
            <p role="alert" className="text-sm text-red-700">
              {bookingError}
            </p>
          )}

          <DialogFooter>
            <DialogClose
              disabled={isBooking}
              className="rounded-xl border border-slate-200 px-4 py-2.5 font-semibold text-dark-blue hover:bg-slate-50 disabled:opacity-50"
            >
              Go back
            </DialogClose>
            <button
              type="button"
              disabled={!selectedSubject || isBooking}
              onClick={() => void submitBooking()}
              className="rounded-xl bg-orange-strong px-4 py-2.5 font-semibold text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isBooking ? 'Submitting…' : 'Confirm booking'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
