import { integer, pgTable, text, time } from 'drizzle-orm/pg-core'
import { relations } from 'drizzle-orm'
import { teacherProfiles } from '@/db/schema/teachers'
import { createId } from '@paralleldrive/cuid2'

const availabilities = pgTable('availabilities', {
  id: text('id')
    .$defaultFn(() => createId())
    .primaryKey(),
  teacherId: text('teacher_id')
    .references(() => teacherProfiles.id, { onDelete: 'cascade' })
    .notNull(),
  dayOfWeek: integer('day_of_week').notNull(),
  startTime: time('start_time').notNull(),
  endTime: time('end_time').notNull(),
})

const availabilitiesRelations = relations(availabilities, ({ one }) => ({
  teacherProfile: one(teacherProfiles, {
    fields: [availabilities.teacherId],
    references: [teacherProfiles.id],
  }),
}))

export { availabilities, availabilitiesRelations }
