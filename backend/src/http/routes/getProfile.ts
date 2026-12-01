import Elysia from 'elysia'
import { auth } from '../auth'

export const getProfile = new Elysia({ prefix: '/me' })
  .use(auth)
  .get('', ({ user }) => user, { auth: true })
