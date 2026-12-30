import { type NextRequest, NextResponse } from 'next/server'
import { isFromVercelCron } from '../vercel-cron'
import { errorResponse } from '@/lib/auth-handlers'
import { deleteOldAiReads } from '@/server/ai'
import { recipeImageService } from '@/server/recipe-image'
import { recipeShareService } from '@/server/recipe-share'
import { swapIdeasService } from '@/server/swap-ideas'

// The cleanup stops starting deletes well before this
export const maxDuration = 300

/**
 * The daily cleanup: deletes the share links that have ended, with the
 * recipes they kept, the times AI did something that no limit counts any
 * more, and the swap ideas AI gave that are no longer reused, then the
 * recipe photos nothing uses any more. Vercel runs it once a day, as
 * vercel.json says.
 */
export async function GET(req: NextRequest) {
  if (!isFromVercelCron(req)) {
    return errorResponse('UNAUTHORIZED', 'Only Vercel Cron can run this.', 401)
  }

  // Quick, so first: the photos take as long as they're let
  const shares = await recipeShareService.deleteEndedShares()
  const aiReads = await deleteOldAiReads()
  const swapIdeas = await swapIdeasService.deleteOldSwapIdeas()
  const photos = await recipeImageService.deleteUnusedPhotos()
  return NextResponse.json({ ...photos, shares, aiReads, swapIdeas })
}
