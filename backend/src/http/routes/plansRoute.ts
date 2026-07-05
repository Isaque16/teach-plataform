import { Elysia, t } from 'elysia'
import db from '@/db/connection'
import { plans } from '@/db/schema'

const plansRoute = new Elysia({ prefix: '/plans' }).get(
  '',
  () => db.select().from(plans),
  {
    response: {
      id: t.String(),
      title: t.String(),
      description: t.String(),
      price: t.String(),
      isActive: t.Boolean(),
    },
  }
)

export default plansRoute
