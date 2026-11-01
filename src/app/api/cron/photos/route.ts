import { type NextRequest, NextResponse } from 'next/server'
import { errorResponse } from '@/lib/auth-handlers'
import { recipeImageService } from '@/server/recipe-image'
import { recipeShareService } from '@/server/recipe-share'

// The cleanup stops starting deletes well before this
export const maxDuration = 300

// Vercel sends the project's CRON_SECRET with each run. With none set,
// nothing can run it
function isFromVercelCron(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  return (
    Boolean(secret) && req.headers.get('authorization') === `Bearer ${secret}`
  )
}

/**
 * The daily cleanup: deletes the share links that have ended, with the
 * recipes they kept, then the recipe photos nothing uses any more. Vercel
 * runs it once a day, as vercel.json says.
 */
export async function GET(req: NextRequest) {
  if (!isFromVercelCron(req)) {
    return errorResponse('UNAUTHORIZED', 'Only Vercel Cron can run this.', 401)
  }

  // Quick, so first: the photos take as long as they're let
  const shares = await recipeShareService.deleteEndedShares()
  const photos = await recipeImageService.deleteUnusedPhotos()
  return NextResponse.json({ ...photos, shares })
}
