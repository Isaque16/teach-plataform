import 'dotenv'
import { Elysia } from 'elysia'
import { cors } from '@elysiajs/cors'
import { env } from '@/env'
import teacherRoute from './routes/teachersRoute'
import bookingRoute from './routes/bookingsRoute'
import subjectRoute from './routes/subjectRoute'
import availabilitiesRoute from './routes/availabilitiesRoute'
import authenticateFromLink from './routes/authenticateFromLink'
import userProfilesRoute from './routes/userProfilesRoute'
import plansRoute from './routes/plansRoute'
import { getProfile } from './routes/getProfile'
import { signOut } from './routes/signOut'
import { sendAuthLink } from './routes/sendAuthLink'
import reviewRoute from './routes/reviewRoute'

const allowedOrigins = new Set([new URL(env.FRONTEND_URL).origin])
if (env.NODE_ENV === 'development') {
  allowedOrigins.add('http://localhost:8080')
}

const app = new Elysia({ prefix: '/api' })
  .use(
    cors({
      origin: [...allowedOrigins],
      credentials: true,
    })
  )
  .use(plansRoute)
  .use(authenticateFromLink)
  .use(sendAuthLink)
  .use(getProfile)
  .use(signOut)
  .use(userProfilesRoute)
  .use(teacherRoute)
  .use(bookingRoute)
  .use(subjectRoute)
  .use(availabilitiesRoute)
  .use(reviewRoute)
  .onError(({ code, status, error }) => {
    switch (code) {
      case 'VALIDATION': {
        status(error.status)
        return error.toResponse()
      }
      case 'NOT_FOUND': {
        return new Response(null, { status: 404 })
      }
      default: {
        console.error(error)
        return new Response(null, { status: 500 })
      }
    }
  })

if (import.meta.main) {
  app.listen(3333)
}

export default app
export type App = typeof app
