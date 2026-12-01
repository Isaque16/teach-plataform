import {
  boolean,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  varchar,
} from 'drizzle-orm/pg-core'
import { createId } from '@paralleldrive/cuid2'
import { createSelectSchema } from 'drizzle-typebox'

const planCategoryEnum = pgEnum('plan_category', ['featured', 'popular', 'new'])

const plans = pgTable('plans', {
  id: text('id')
    .$defaultFn(() => createId())
    .primaryKey(),
  title: varchar('title', { length: 255 }).notNull(),
  category: planCategoryEnum('category').notNull(),
  description: varchar('description', { length: 255 }).notNull(),
  price: varchar('price', { length: 255 }).notNull(),
  currency: varchar('currency', { length: 3 }).notNull().default('USD'),
  lessonsPerMonth: integer('lessons_per_month').notNull().default(4),
  features: jsonb('features').$type<string[]>().notNull().default([]),
  isActive: boolean('is_active').notNull().default(true),
})

const plansSelectSchema = createSelectSchema(plans)

export { plans, planCategoryEnum, plansSelectSchema }
