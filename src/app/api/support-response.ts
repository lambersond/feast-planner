import { errorResponse } from '@/lib/auth-handlers'
import type { SupportFailure } from '@/server/support'

const STATUS: Record<SupportFailure['error'], number> = {
  BAD_SIGNATURE: 400,
  NO_ACCOUNT: 404,
  NOT_SUPPORTING: 404,
  ALREADY_SUPPORTING: 409,
  SUPPORT_UNAVAILABLE: 503,
}

/** Why support couldn't be started, managed or recorded. */
export const refused = ({ error, message }: SupportFailure) =>
  errorResponse(error, message, STATUS[error])
