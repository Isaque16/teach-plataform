import { pgEnum, pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import { users } from './users'

import { subjects } from './subjects'
import { relations } from 'drizzle-orm'
import { createId } from '@paralleldrive/cuid2'
import {
  createInsertSchema,
  createSelectSchema,
  createUpdateSchema,
} from 'drizzle-typebox'
import { availabilities } from './availabilities'

const bookingStatusEnum = pgEnum('booking_status', [
  'pending',
  'confirmed',
  'canceled',
  'completed',
])

const bookings = pgTable('bookings', {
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
  availabilityId: text('availability_id').references(() => availabilities.id, {
    onDelete: 'set null',
  }),
  startAt: timestamp('start_at', { withTimezone: true }).notNull(),
  endAt: timestamp('end_at', { withTimezone: true }).notNull(),
  status: bookingStatusEnum('status').default('pending').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

const bookingsSelectSchema = createSelectSchema(bookings)
const bookingsInsertSchema = createInsertSchema(bookings)
const bookingsUpdateSchema = createUpdateSchema(bookings)

const bookingsRelation = relations(bookings, ({ one }) => ({
  availability: one(availabilities, {
    fields: [bookings.availabilityId],
    references: [availabilities.id],
  }),
  subject: one(subjects, {
    fields: [bookings.subjectId],
    references: [subjects.id],
  }),
  teacher: one(users, { fields: [bookings.teacherId], references: [users.id] }),
  student: one(users, { fields: [bookings.studentId], references: [users.id] }),
}))

export {
  bookings,
  bookingStatusEnum,
  bookingsSelectSchema,
  bookingsInsertSchema,
  bookingsUpdateSchema,
  bookingsRelation,
}
