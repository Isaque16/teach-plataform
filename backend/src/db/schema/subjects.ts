import { pgTable, text, varchar } from 'drizzle-orm/pg-core'
import { createId } from '@paralleldrive/cuid2'
import { createInsertSchema, createSelectSchema, createUpdateSchema } from 'drizzle-typebox'

const subjects = pgTable('subjects', {
  id: text('id')
    .$defaultFn(() => createId())
    .primaryKey(),
  name: varchar('name', { length: 100 }).notNull().unique(),
  slug: varchar('slug', { length: 100 }).notNull().unique(),
})

const subjectSelectSchema = createSelectSchema(subjects)
const subjectInsertSchema = createInsertSchema(subjects)
const subjectUpdateSchema = createUpdateSchema(subjects)

export { subjects, subjectSelectSchema, subjectInsertSchema, subjectUpdateSchema }
