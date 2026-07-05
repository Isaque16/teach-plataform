import { pgEnum, pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import { users } from './users'

import { subjects } from './subjects'
import { relations } from 'drizzle-orm'
import { createId } from '@paralleldrive/cuid2'

export const bookingStatusEnum = pgEnum('booking_status', [
  'pending',
  'confirmed',
  'canceled',
  'completed',
])

export const bookings = pgTable('bookings', {
  id: text('id')
    .$defaultFn(() => createId())
    .primaryKey(),
  studentId: text('student_id')
    .references(() => users.id)
    .notNull(),
  teacherId: text('teacher_id')
    .references(() => users.id)
    .notNull(),
  subjectId: text('subject_id')
    .references(() => subjects.id)
    .notNull(),
  startAt: timestamp('start_at', { withTimezone: true }).notNull(),
  endAt: timestamp('end_at', { withTimezone: true }).notNull(),
  status: bookingStatusEnum('status').default('pending').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

export const bookingsRelation = relations(bookings, ({ one }) => ({
  subject: one(subjects, {
    fields: [bookings.subjectId],
    references: [subjects.id],
  }),
  teacher: one(users, { fields: [bookings.teacherId], references: [users.id] }),
  student: one(users, { fields: [bookings.studentId], references: [users.id] }),
}))
