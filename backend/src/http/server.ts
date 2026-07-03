import { Elysia } from 'elysia'
import teachersRoute from './routes/teachersRoute'
import bookingsRoute from '@/http/routes/bookingsRoute'

const app = new Elysia({ prefix: '/api' })
  .use(teachersRoute)
  .use(bookingsRoute)
  .get('/', () => 'Hello Elysia')
  .listen(3333)

console.log(
  `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`
)

export default app
