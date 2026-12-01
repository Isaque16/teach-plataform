import { index, pgTable, text, timestamp, varchar } from 'drizzle-orm/pg-core'
import { createId } from '@paralleldrive/cuid2'
import { createInsertSchema } from 'drizzle-typebox'

/**
 * Magic-link authentication requests.
 *
 * Links are keyed by email (not user id) because the user may not exist yet:
 * accounts are created on first successful verification.
 *
 * - `code` is the JWT `jti` embedded in the emailed token, making each token single-use.
 * - `usedAt` is set when the link is consumed (rows are kept so they still count
 *   towards the per-email rate limit window).
 */
const authLinks = pgTable(
  'auth_links',
  {
    id: text('id')
      .$defaultFn(() => createId())
      .primaryKey(),
    code: text('code').notNull().unique(),
    email: varchar('email', { length: 255 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
  },
  (table) => [index('auth_links_email_created_at_idx').on(table.email, table.createdAt)]
)

const authLinksInsertSchema = createInsertSchema(authLinks)

export { authLinks, authLinksInsertSchema }
