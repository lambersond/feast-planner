import assert from 'node:assert'
import type { JWT } from 'next-auth/jwt'

export function validateToken(jwt: JWT | null) {
  assert.ok(jwt, 'No token found')
  assert.ok(jwt.id, 'No id found in token')

  return jwt
}
