import { treaty } from '@elysia/eden'
import type { App } from '~/../../backend/src/http/server'

const configuredApiUrl =
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3333/api'
const apiOrigin = new URL(configuredApiUrl).origin

let sessionToken: string | null = null

export function setSessionToken(token: string | null) {
  sessionToken = token
}

const edenFetch: typeof fetch = (input, init) => {
  const headers = new Headers(init?.headers)
  if (sessionToken) {
    headers.set('Authorization', `Bearer ${sessionToken}`)
  }

  return fetch(input, {
    ...init,
    credentials: 'include',
    headers,
  })
}

const eden = treaty<App>(apiOrigin, { fetcher: edenFetch })

export default eden
