import { type NextRequest } from 'next/server'
import {
  done,
  fromElsewhere,
  refused,
} from '@/app/api/household/household-response'
import { errorResponse, withUser } from '@/lib/auth-handlers'
import { householdService } from '@/server/household'
import { parseId } from '@/utils/parse-id'

type Context = { params: Promise<{ id: string }> }

/** Declines an invitation to the person. Nobody is told. */
export const POST = withUser<Context>(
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

    const failure = await householdService.declineInvitation(user.id, id)
    return failure ? refused(failure) : done()
  },
)
