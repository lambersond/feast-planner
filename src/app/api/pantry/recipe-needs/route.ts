import { NextResponse } from 'next/server'
import { withUser } from '@/lib/auth-handlers'
import { pantryService } from '@/server/pantry'

/**
 * What each recipe in the person's library needs, the newest first, for
 * the browser to count against the pantry it has: the library is every
 * recipe anyone in their household saved, as GET /api/user lists it. It
 * asks nothing, so there's nothing to check. It isn't kept offline.
 */
export const GET = withUser(async (_req, _context, user) =>
  NextResponse.json(await pantryService.getRecipeNeeds(user.id)),
)
