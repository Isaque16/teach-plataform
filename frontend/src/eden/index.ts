import { treaty } from '@elysia/eden'
import type { App } from '~/../../backend/src/http/server'

const eden = treaty<App>('localhost:3333')

export default eden
