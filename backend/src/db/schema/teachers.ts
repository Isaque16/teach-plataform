import { boolean, index, numeric, pgTable, text } from 'drizzle-orm/pg-core'
import { users } from './users'
import { relations } from 'drizzle-orm'
import { reviews } from './reviews'
import { subjects } from './subjects'
import { availabilities } from '@/db/schema/availabilities'
import { createId } from '@paralleldrive/cuid2'

const teacherProfiles = pgTable('teacher_profiles', {
  id: text('id')
    .$defaultFn(() => createId())
    .primaryKey(),
  userId: text('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  hourlyRate: numeric('hourly_rate', { precision: 10, scale: 2 }).notNull(),
  bioVideoUrl: text('bio_video_url'),
  isVerified: boolean('is_verified').default(false).notNull(),
  averageRating: numeric('average_rating', { precision: 3, scale: 2 }).default(
    '0.00'
  ),
})

const teacherSubjects = pgTable(
  'teacher_subjects',
  {
    teacherId: text('teacher_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    subjectId: text('subject_id')
      .references(() => subjects.id, { onDelete: 'cascade' })
      .notNull(),
  },
  (t) => [index('pk').on(t.teacherId, t.subjectId)]
)

const teacherProfilesRelations = relations(
  teacherProfiles,
  ({ one, many }) => ({
    user: one(users, {
      fields: [teacherProfiles.userId],
      references: [users.id],
    }),
    subjects: many(teacherSubjects),
    availabilities: many(availabilities),
    reviews: many(reviews),
  })
)

const teacherSubjectsRelations = relations(
  teacherSubjects,
  ({ one }) => ({
    teacherProfile: one(teacherProfiles, {
      fields: [teacherSubjects.teacherId],
      references: [teacherProfiles.userId],
    }),
    subject: one(subjects, {
      fields: [teacherSubjects.subjectId],
      references: [subjects.id],
    }),
  })
)

export {
  teacherProfiles,
  teacherSubjects,
  teacherProfilesRelations,
  teacherSubjectsRelations,
}
