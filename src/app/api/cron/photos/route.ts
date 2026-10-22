import { type NextRequest, NextResponse } from 'next/server'
import { errorResponse } from '@/lib/auth-handlers'
import { recipeImageService } from '@/server/recipe-image'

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
 * Deletes the recipe photos nothing uses any more. Vercel runs it once a
 * day, as vercel.json says.
 */
export async function GET(req: NextRequest) {
  if (!isFromVercelCron(req)) {
    return errorResponse('UNAUTHORIZED', 'Only Vercel Cron can run this.', 401)
  }

  return NextResponse.json(await recipeImageService.deleteUnusedPhotos())
}
