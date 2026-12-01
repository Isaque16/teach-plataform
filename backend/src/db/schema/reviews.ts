import { integer, pgTable, text, timestamp, index } from 'drizzle-orm/pg-core'
import { bookings } from './bookings'
import { users } from './users'
import { relations } from 'drizzle-orm'
import { teacherProfiles } from './teachers'
import { profiles } from './profiles'
import { createId } from '@paralleldrive/cuid2'
import { createSelectSchema, createInsertSchema } from 'drizzle-typebox'

const reviews = pgTable(
  'reviews',
  {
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
    reviewerId: text('reviewer_id')
      .references(() => users.id)
      .notNull(),
    targetUserId: text('target_user_id')
      .references(() => users.id)
      .notNull(),
    rating: integer('rating').notNull(),
    comment: text('comment'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('reviews_target_created_idx').on(table.targetUserId, table.createdAt),
  ]
)

const reviewsSelectSchema = createSelectSchema(reviews)
const reviewsInsertSchema = createInsertSchema(reviews)

const reviewsRelations = relations(reviews, ({ one }) => ({
  booking: one(bookings, {
    fields: [reviews.bookingId],
    references: [bookings.id],
  }),
  teacher: one(teacherProfiles, {
    fields: [reviews.teacherId],
    references: [teacherProfiles.userId],
  }),
  reviewerProfile: one(profiles, {
    fields: [reviews.reviewerId],
    references: [profiles.userId],
  }),
}))

export { reviews, reviewsRelations, reviewsSelectSchema, reviewsInsertSchema }
