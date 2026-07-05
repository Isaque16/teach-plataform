import 'dotenv'
import { Elysia } from 'elysia'
import teacherRoute from './routes/teachersRoute'
import bookingRoute from '@/http/routes/bookingsRoute'
import subjectRoute from '@/http/routes/subjectRoute'
import availabilitiesRoute from '@/http/routes/availabilitiesRoute'
import authenticateFromLink from '@/http/routes/authenticateFromLink'
import userProfilesRoute from '@/http/routes/userProfilesRoute'
import plansRoute from '@/http/routes/plansRoute'
import { getProfile } from '@/http/routes/getProfile'
import { signOut } from '@/http/routes/signOut'
import { sendAuthLink } from '@/http/routes/sendAuthLink'

const app = new Elysia({ prefix: '/api' })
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
  .listen(3333)

export default app
