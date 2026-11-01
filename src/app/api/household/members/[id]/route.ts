import { type NextRequest } from 'next/server'
import { refused } from '@/app/api/household-response'
import { done, fromElsewhere } from '@/app/api/responses'
import { errorResponse, withUser } from '@/lib/auth-handlers'
import { householdService } from '@/server/household'
import { parseId } from '@/utils/parse-id'
import type { IdContext } from '@/app/api/types'

/**
 * Takes someone out of the person's household: themselves, to leave it, or
 * another member, which only its owner can do.
 */
export const DELETE = withUser<IdContext>(
  async (req: NextRequest, { params }, user) => {
    const elsewhere = fromElsewhere(req)
    if (elsewhere) return elsewhere

    const { id } = await params
    const memberId = parseId(id)
    if (!memberId) {
      return errorResponse(
        'NOT_FOUND',
        'That person isn’t in your household.',
        404,
      )
    }

    const failure = await householdService.removeMember(user.id, memberId)
    return failure ? refused(failure) : done()
  },
)
