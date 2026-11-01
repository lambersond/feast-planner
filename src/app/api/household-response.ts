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

/** For an invitation whose id isn't one, as for one that's gone. */
export const invitationGone = () =>
  errorResponse('NOT_FOUND', 'That invitation isn’t there anymore.', 404)
