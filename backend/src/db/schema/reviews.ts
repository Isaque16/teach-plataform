import { integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import { bookings } from './bookings'
import { users } from './users'
import { relations } from 'drizzle-orm'
import { teacherProfiles } from './teachers'
import { profiles } from './profiles'
import { createId } from '@paralleldrive/cuid2'

export const reviews = pgTable('reviews', {
  id: text('id')
    .$defaultFn(() => createId())
    .primaryKey(),
  bookingId: text('booking_id')
    .references(() => bookings.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  studentId: text('student_id')
    .references(() => users.id)
    .notNull(),
  teacherId: text('teacher_id')
    .references(() => users.id)
    .notNull(),
  rating: integer('rating').notNull(),
  comment: text('comment'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

export const reviewsRelations = relations(reviews, ({ one }) => ({
  teacher: one(teacherProfiles, {
    fields: [reviews.teacherId],
    references: [teacherProfiles.userId],
  }),
  studentProfile: one(profiles, {
    fields: [reviews.studentId],
    references: [profiles.userId],
  }),
}))
