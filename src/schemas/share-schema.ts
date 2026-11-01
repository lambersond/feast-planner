import { z } from 'zod'

/**
 * A share link's token, as Feast Planner makes them: 32 bytes in base64url.
 * Anything else can't be one, so isn't looked up.
 */
export const shareTokenSchema = z.string().regex(/^[\w-]{43}$/)
