import { type NextRequest, NextResponse } from 'next/server'
import { errorResponse } from '@/lib/auth-handlers'
import { isBrowserDay } from '@/server/calendar-day'

/** What a change answers with when it has nothing to say. */
export const done = () => new NextResponse(undefined, { status: 204 })

// Browsers say which site a request comes from. next-auth's Lax cookies
// already keep other sites from making changes as someone, such as to their
// household or their photos; this turns them away even so. Browsers too old
// to say are left to the cookies
function isCrossSite(req: NextRequest) {
  return (
    req.headers.has('sec-fetch-site') &&
    req.headers.get('sec-fetch-site') !== 'same-origin'
  )
}

/** A refusal for a change sent from another site, if it was. */
export function fromElsewhere(
  req: NextRequest,
  message = 'That can only be done from Feast Planner.',
) {
  if (!isCrossSite(req)) return
  return errorResponse('CROSS_SITE', message, 403)
}

/**
 * A refusal for a day no browser could send as its day, or as a day up to
 * `daysAfter` after it, as from a device whose clock is wrong, if it is
 * one. Kept, a day to come would stop meals flagging the pantry until then.
 */
export function wrongDay(day: string, daysAfter = 0) {
  if (isBrowserDay(day, new Date(), daysAfter)) return
  return errorResponse(
    'INVALID_DATE',
    'Check your device’s date, then try again.',
    400,
  )
}
