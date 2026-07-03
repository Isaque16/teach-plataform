import { Elysia } from 'elysia'
import teacherRoute from './routes/teachersRoute'
import bookingRoute from '@/http/routes/bookingsRoute'
import subjectRoute from '@/http/routes/subjectRoute'
import availabilitiesRoute from '@/http/routes/availabilitiesRoute'

const app = new Elysia({ prefix: '/api' })
  .use(teacherRoute)
  .use(bookingRoute)
  .use(subjectRoute)
  .use(availabilitiesRoute)
  .get('/', () => 'Hello Elysia')
  .listen(3333)

console.log(
  `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`
)

export default app
