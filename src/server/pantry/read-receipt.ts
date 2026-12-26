import 'server-only'
import { readReceiptFromPhotos } from './receipt-reader'
import { AI_READS_PER_DAY } from '@/constants'
import { isAiAccessError, photoModel, startAiRead } from '@/server/ai'
import type { ReceiptResult } from './types'
import type { PhotoData } from '@/schemas/photo-schema'

const NOT_A_RECEIPT: ReceiptResult = {
  error: 'NOT_A_RECEIPT',
  message:
    'That doesn’t look like a receipt. Try a photo of the whole receipt, flat and in good light.',
}
const NO_FOOD: ReceiptResult = {
  error: 'NO_FOOD',
  message:
    'No food or drink found on that receipt. If there is some, try a closer, sharper photo.',
}
// AI Gateway turned the model away: trying again won't help until the model
// or the account changes
const UNAVAILABLE: ReceiptResult = {
  error: 'AI_UNAVAILABLE',
  message: 'Reading receipts isn’t available right now.',
}
const FAILED: ReceiptResult = {
  error: 'AI_FAILED',
  message: 'Feast Planner couldn’t read the receipt just now. Try again.',
}

// What a failed read logs, never the error itself: an AI Gateway error keeps
// the provider's, which has the request, photos and all, and an answer that
// didn't fit keeps it whole, which could hold a card number
function logged(error: unknown) {
  const { name, statusCode, message } = (error ?? {}) as {
    name?: unknown
    statusCode?: unknown
    message?: unknown
  }
  return { name, statusCode, message }
}

/**
 * Reads the food and drink on a receipt from photos of it with AI, for
 * someone to tick what to add to their pantry, within their daily limit and
 * everyone's, which pages and photos of recipes share. The photos are only
 * read, never kept.
 */
export async function readReceiptFor(
  userId: number,
  photos: PhotoData[],
): Promise<ReceiptResult> {
  const model = photoModel()
  if (!model) {
    return {
      error: 'AI_UNAVAILABLE',
      message: 'Reading receipts isn’t turned on yet.',
    }
  }

  // Counted before reading, so photos that aren't a receipt, or show no
  // food, count too
  const start = await startAiRead(userId)
  if (start === 'limit') {
    return {
      error: 'AI_LIMIT',
      message: `AI reads up to ${AI_READS_PER_DAY} pages, photos and receipts a day for each person, and you’ve reached that today. Try again tomorrow, or type what you bought.`,
    }
  }
  if (start === 'paused') {
    return {
      error: 'AI_UNAVAILABLE',
      message:
        'Reading receipts is paused for today. Try again tomorrow, or type what you bought.',
    }
  }

  try {
    const read = await readReceiptFromPhotos(photos, model)
    if (!read) return NOT_A_RECEIPT
    if (read.items.length === 0) return NO_FOOD
    return read
  } catch (error) {
    if (isAiAccessError(error)) {
      console.error(
        'AI Gateway turned away reading a receipt: check RECIPE_PHOTO_MODEL (or RECIPE_AI_MODEL) and the AI Gateway account',
        logged(error),
      )
      return UNAVAILABLE
    }
    console.error('Reading a receipt failed', logged(error))
    return FAILED
  }
}
