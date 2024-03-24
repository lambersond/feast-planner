import assert from 'assert'
import type { JWT } from 'next-auth/jwt'

export function validateToken(jwt: JWT | null) {
  assert(jwt, 'No token found')
  assert(jwt.id, 'No id found in token')

  return jwt
}
