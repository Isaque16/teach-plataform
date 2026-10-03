import { pgEnum, pgTable, text, timestamp, varchar } from 'drizzle-orm/pg-core'
import { relations } from 'drizzle-orm'
import { profiles } from './profiles'
import { teacherProfiles } from './teachers'
import { createId } from '@paralleldrive/cuid2'
import { createInsertSchema, createSelectSchema, createUpdateSchema } from 'drizzle-typebox'

const roleEnum = pgEnum('user_role', ['student', 'teacher', 'admin'])

const users = pgTable('users', {
  id: text('id')
    .$defaultFn(() => createId())
    .primaryKey(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  role: roleEnum('role').default('student').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

const usersSelectSchema = createSelectSchema(users)
const userInsertSchema = createInsertSchema(users)
const userUpdateSchema = createUpdateSchema(users)

const usersRelations = relations(users, ({ one }) => ({
  profile: one(profiles, { fields: [users.id], references: [profiles.userId] }),
  teacherProfile: one(teacherProfiles, {
    fields: [users.id],
    references: [teacherProfiles.userId],
  }),
}))

export { users, roleEnum, usersRelations, usersSelectSchema, userInsertSchema, userUpdateSchema }
