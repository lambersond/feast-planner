import { type NextRequest } from 'next/server'
import { done, fromElsewhere } from '../household-response'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { planNoticesSchema } from '@/schemas/household-schema'
import { planNoticeService } from '@/server/plan-notice'

/** Turns on or off being told when someone plans meals for the household. */
export const PATCH = withUser(async (req: NextRequest, _context, user) => {
  const elsewhere = fromElsewhere(req)
  if (elsewhere) return elsewhere

  const parsed = planNoticesSchema.safeParse(await readJson(req))
  if (!parsed.success) {
    return errorResponse(
      'INVALID_SETTING',
      'Say whether to be told when someone plans meals.',
      400,
    )
  }

  await planNoticeService.setPlanNotices(user.id, parsed.data.planNotices)
  return done()
})
