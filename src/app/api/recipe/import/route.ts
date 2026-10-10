import { importResponse } from './import-response'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { importRequestSchema } from '@/schemas/recipe-schema'
import { importRecipeFor } from '@/server/recipe-import'
import type { NextRequest } from 'next/server'

// A Pinterest pin means two page fetches, each allowed up to 10 seconds, and
// AI can take up to 25 more to read a page
export const maxDuration = 60

export const POST = withUser(async (req: NextRequest, _context, user) => {
  const parsed = importRequestSchema.safeParse(await readJson(req))
  if (!parsed.success) {
    return errorResponse('INVALID_URL', parsed.error.issues[0].message, 400)
  }

  return importResponse(
    user.id,
    await importRecipeFor(user.id, parsed.data.url),
  )
})
