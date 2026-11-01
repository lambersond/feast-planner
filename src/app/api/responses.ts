import { type NextRequest, NextResponse } from 'next/server'
import { errorResponse } from '@/lib/auth-handlers'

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
