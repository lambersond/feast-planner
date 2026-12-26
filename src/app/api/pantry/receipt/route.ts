import { type NextRequest, NextResponse } from 'next/server'
import { fromElsewhere } from '@/app/api/responses'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { receiptPhotosSchema } from '@/schemas/pantry-schema'
import { type ReceiptErrorCode, readReceiptFor } from '@/server/pantry'

// AI can take up to 60 seconds to read the photos (TIMEOUT_MS), with time to
// spare to say so when it runs out
export const maxDuration = 90

const STATUS: Record<ReceiptErrorCode, number> = {
  NOT_A_RECEIPT: 422,
  NO_FOOD: 422,
  AI_LIMIT: 429,
  AI_FAILED: 502,
  AI_UNAVAILABLE: 503,
}

/**
 * Reads the food and drink on photos of a shop receipt with AI, for the
 * person to tick what to add to their pantry. The photos are only read,
 * never kept.
 */
export const POST = withUser(async (req: NextRequest, _context, user) => {
  // Each read costs Feast Planner, so another site can't ask for one, even
  // before the photos are read
  const elsewhere = fromElsewhere(
    req,
    'Receipts can only be read from Feast Planner.',
  )
  if (elsewhere) return elsewhere

  const parsed = receiptPhotosSchema.safeParse(await readJson(req))
  if (!parsed.success) {
    return errorResponse('INVALID_PHOTO', parsed.error.issues[0].message, 400)
  }

  const result = await readReceiptFor(user.id, parsed.data.photos)
  if ('error' in result) {
    return errorResponse(result.error, result.message, STATUS[result.error])
  }
  return NextResponse.json({ items: result.items, more: result.more })
})
