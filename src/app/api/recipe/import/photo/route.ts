import { importResponse } from '../import-response'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { photoImportSchema } from '@/schemas/recipe-schema'
import { importPhotosFor } from '@/server/recipe-import'
import type { NextRequest } from 'next/server'

// AI can take up to 60 seconds to read the photos (PHOTO_TIMEOUT_MS), with
// time to spare to say so when it runs out
export const maxDuration = 90

/**
 * Reads a recipe from photos of it, such as a cookbook page, into a draft
 * to review. The photos are only read, never kept.
 */
export const POST = withUser(async (req: NextRequest, _context, user) => {
  const parsed = photoImportSchema.safeParse(await readJson(req))
  if (!parsed.success) {
    return errorResponse('INVALID_PHOTO', parsed.error.issues[0].message, 400)
  }

  return importResponse(
    user.id,
    await importPhotosFor(user.id, parsed.data.photos),
  )
})
