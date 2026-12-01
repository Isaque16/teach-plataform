import { relations } from 'drizzle-orm'
import { pgTable, text, varchar } from 'drizzle-orm/pg-core'
import { users } from './users'
import { plans } from './plans'
import { createId } from '@paralleldrive/cuid2'

export const profiles = pgTable('profiles', {
  id: text('id')
    .$defaultFn(() => createId())
    .primaryKey(),
  userId: text('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  firstName: varchar('first_name', { length: 100 }).notNull(),
  lastName: varchar('last_name', { length: 100 }).notNull(),
  avatarUrl: text('avatar_url'),
  country: varchar('country', { length: 100 }),
  timezone: varchar('timezone', { length: 100 }).default('UTC').notNull(),
  bio: text('bio'),
  planId: text('plan_id').references(() => plans.id, { onDelete: 'set null' }),
})

export const profilesRelations = relations(profiles, ({ one }) => ({
  plan: one(plans, {
    fields: [profiles.planId],
    references: [plans.id],
  }),
}))
