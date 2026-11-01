import 'server-only'
import { createHash, createHmac, randomBytes } from 'node:crypto'

// How much of a link's token is chance: 256 bits, so nobody can guess one
const SEED_BYTES = 32

/** What a new link's token is made from, at random. */
export const newSeed = () => randomBytes(SEED_BYTES).toString('base64url')

/**
 * A link's token, made from its seed with the server's secret. Only the
 * token's hash is kept, to find the link by, so the database alone gives
 * nobody a link that works, yet the token can be made again for its sharer
 * to see the same link. 32 bytes in base64url.
 */
export function tokenFor(seed: string) {
  const secret = process.env.NEXTAUTH_SECRET
  if (!secret) throw new Error('Share links need NEXTAUTH_SECRET to be set')
  return createHmac('sha256', secret)
    .update(`recipe-share:${seed}`)
    .digest('base64url')
}

/** The SHA-256 of a link's token, which is how the link is found. */
export const hashOf = (token: string) =>
  createHash('sha256').update(token).digest('base64url')
