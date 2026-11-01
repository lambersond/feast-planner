import { errorResponse } from '@/lib/auth-handlers'
import type { ShareFailure } from '@/server/recipe-share'

// A link that's gone answers as one never made, so links can't be probed
const STATUS: Record<ShareFailure['error'], number> = {
  NOT_FOUND: 404,
  SHARE_GONE: 404,
  NOT_ALLOWED: 403,
  OWN_SHARE: 403,
  SHARE_LIMIT: 429,
}

/** Why a recipe couldn't be shared, or a copy added from a link. */
export const shareRefused = ({ error, message }: ShareFailure) =>
  errorResponse(error, message, STATUS[error])
