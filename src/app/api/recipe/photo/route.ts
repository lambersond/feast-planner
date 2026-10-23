import { type NextRequest, NextResponse } from 'next/server'
import { RECIPE_PHOTO_LIMITS } from '@/constants'
import { errorResponse, withUser } from '@/lib/auth-handlers'
import { type PhotoFailure, recipeImageService } from '@/server/recipe-image'

const STATUS: Record<PhotoFailure['error'], number> = {
  INVALID_PHOTO: 400,
  PHOTO_TOO_BIG: 413,
  PHOTO_LIMIT: 429,
  PHOTOS_UNAVAILABLE: 503,
}

const refused = ({ error, message }: PhotoFailure) =>
  errorResponse(error, message, STATUS[error])

// Browsers say which site a request comes from. next-auth's Lax cookies
// already keep other sites from adding photos as someone; this turns them
// away even so. Browsers too old to say are left to the cookies
function isCrossSite(req: NextRequest) {
  return (
    req.headers.has('sec-fetch-site') &&
    req.headers.get('sec-fetch-site') !== 'same-origin'
  )
}

/**
 * Keeps a photo someone is adding to a recipe, sent as the JPEG's bytes,
 * and gives its address to save the recipe with.
 */
export const POST = withUser(async (req: NextRequest, _context, user) => {
  if (isCrossSite(req)) {
    return errorResponse(
      'CROSS_SITE',
      'Photos can only be added from Feast Planner.',
      403,
    )
  }

  // Turned away before it's read when it says it's too big. Its real size
  // is checked once it has been read
  if (Number(req.headers.get('content-length')) > RECIPE_PHOTO_LIMITS.bytes) {
    return refused(recipeImageService.PHOTO_TOO_BIG)
  }

  const result = await recipeImageService.addPhoto(
    user.id,
    new Uint8Array(await req.arrayBuffer()),
  )
  if ('error' in result) return refused(result)

  return NextResponse.json(result, { status: 201 })
})
