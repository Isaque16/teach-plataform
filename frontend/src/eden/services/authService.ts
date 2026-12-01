import eden, { setSessionToken } from '../client.ts'

export type AccountType = 'student' | 'teacher'
export type AuthUser = {
  id: string
  email: string
  role: AccountType | 'admin'
  createdAt?: Date | string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function getApiErrorMessage(error: unknown, fallback: string) {
  if (isRecord(error) && isRecord(error.value)) {
    const message = error.value.message
    if (typeof message === 'string') return message
  }
  if (error instanceof Error && error.message) return error.message
  return fallback
}

function isAuthUser(value: unknown): value is AuthUser {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.email === 'string' &&
    (value.role === 'student' ||
      value.role === 'teacher' ||
      value.role === 'admin')
  )
}

export async function requestAuthLink(
  email: string,
  accountType?: AccountType
) {
  const { data, error } = await eden.api['send-auth-link'].post({
    email,
    ...(accountType ? { accountType } : {}),
  })
  if (error) throw error
  return data
}

export async function authenticateFromLink(token: string) {
  const { data, error } = await eden.api['authenticate-from-link'].post({
    token,
  })
  if (error) throw error
  if (
    !isRecord(data) ||
    !('user' in data) ||
    !('sessionToken' in data) ||
    !('isNewUser' in data) ||
    !isAuthUser(data.user) ||
    typeof data.sessionToken !== 'string' ||
    typeof data.isNewUser !== 'boolean'
  ) {
    throw new Error('The authentication response was incomplete.')
  }

  setSessionToken(data.sessionToken)
  return {
    user: data.user,
    sessionToken: data.sessionToken,
    isNewUser: data.isNewUser,
  }
}

export async function getCurrentUser() {
  const { data, error } = await eden.api.me.get()
  if (error) {
    if (error.status === 401) return null
    throw error
  }
  if (!isAuthUser(data)) {
    throw new Error('The session response was invalid.')
  }
  return data
}

export async function signOutRequest() {
  const { error } = await eden.api['sign-out'].post()
  if (error) throw error
  setSessionToken(null)
}
