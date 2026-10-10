import { importResponse } from '../import-response'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { pageImportSchema } from '@/schemas/recipe-schema'
import { importPageFor } from '@/server/recipe-import'
import type { NextRequest } from 'next/server'

// The page comes with the request, but AI can take up to 25 seconds to read
// it, and a pin's recipe is still downloaded
export const maxDuration = 60

/**
 * Imports a recipe from a page someone's browser sent, as the bookmarklet
 * does for sites that turn the server away.
 */
export const POST = withUser(async (req: NextRequest, _context, user) => {
  const parsed = pageImportSchema.safeParse(await readJson(req))
  if (!parsed.success) {
    return errorResponse('INVALID_PAGE', parsed.error.issues[0].message, 400)
  }

  return importResponse(user.id, await importPageFor(user.id, parsed.data))
})
