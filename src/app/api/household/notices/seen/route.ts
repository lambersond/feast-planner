import { type NextRequest } from 'next/server'
import { done, fromElsewhere } from '../../household-response'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { seenNoticesSchema } from '@/schemas/household-schema'
import { planNoticeService } from '@/server/plan-notice'

/**
 * Marks the person's notices seen, as when the bell shows them: those of
 * the ids given that haven't changed since `at`, when they were read.
 */
export const POST = withUser(async (req: NextRequest, _context, user) => {
  const elsewhere = fromElsewhere(req)
  if (elsewhere) return elsewhere

  const parsed = seenNoticesSchema.safeParse(await readJson(req))
  if (!parsed.success) {
    return errorResponse(
      'INVALID_NOTICES',
      'Say which notifications were seen, and when they were read.',
      400,
    )
  }

  const { ids, at } = parsed.data
  await planNoticeService.markSeen(user.id, ids, new Date(at))
  return done()
})
