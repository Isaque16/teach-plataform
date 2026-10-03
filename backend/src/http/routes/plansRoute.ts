import { Elysia, t } from 'elysia'
import db from '@/db/connection'
import { plans, plansSelectSchema } from '@/db/schema'

const plansRoute = new Elysia({ prefix: '/plans' }).get(
  '',
  async () => await db.select().from(plans),
  { response: t.Array(plansSelectSchema) }
)

export default plansRoute
