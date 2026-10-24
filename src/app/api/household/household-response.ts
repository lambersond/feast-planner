import { type NextRequest, NextResponse } from 'next/server'
import { errorResponse } from '@/lib/auth-handlers'
import type { HouseholdFailure } from '@/server/household'

const STATUS: Record<HouseholdFailure['error'], number> = {
  SELF_INVITE: 400,
  NOT_OWNER: 403,
  NOT_ALLOWED: 403,
  NO_HOUSEHOLD: 404,
  NOT_FOUND: 404,
  ALREADY_IN_HOUSEHOLD: 409,
  ALREADY_MEMBER: 409,
  HOUSEHOLD_FULL: 422,
  INVITE_LIMIT: 429,
}

/** Why the household or invitation couldn't be changed, for the person. */
export const refused = ({ error, message }: HouseholdFailure) =>
  errorResponse(error, message, STATUS[error])

/** What a change answers with when it has nothing to say. */
export const done = () => new NextResponse(undefined, { status: 204 })

// Browsers say which site a request comes from. next-auth's Lax cookies
// already keep other sites from changing someone's household; this turns
// them away even so. Browsers too old to say are left to the cookies
function isCrossSite(req: NextRequest) {
  return (
    req.headers.has('sec-fetch-site') &&
    req.headers.get('sec-fetch-site') !== 'same-origin'
  )
}

/** A refusal for a change sent from another site, if it was. */
export function fromElsewhere(req: NextRequest) {
  if (!isCrossSite(req)) return
  return errorResponse(
    'CROSS_SITE',
    'That can only be done from Feast Planner.',
    403,
  )
}
