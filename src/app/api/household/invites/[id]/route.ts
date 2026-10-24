import { type NextRequest } from 'next/server'
import { done, fromElsewhere, refused } from '../../household-response'
import { errorResponse, withUser } from '@/lib/auth-handlers'
import { householdService } from '@/server/household'
import { parseId } from '@/utils/parse-id'

type Context = { params: Promise<{ id: string }> }

/** Cancels one of the household's invitations: its owner's, or its sender's. */
export const DELETE = withUser<Context>(
  async (req: NextRequest, { params }, user) => {
    const elsewhere = fromElsewhere(req)
    if (elsewhere) return elsewhere

    const { id: rawId } = await params
    const id = parseId(rawId)
    if (!id) {
      return errorResponse(
        'NOT_FOUND',
        'That invitation isn’t there anymore.',
        404,
      )
    }

    const failure = await householdService.cancelInvite(user.id, id)
    return failure ? refused(failure) : done()
  },
)
