import { type NextRequest } from 'next/server'
import { invitationGone, refused } from '@/app/api/household-response'
import { done, fromElsewhere } from '@/app/api/responses'
import { withUser } from '@/lib/auth-handlers'
import { householdService } from '@/server/household'
import { parseId } from '@/utils/parse-id'
import type { IdContext } from '@/app/api/types'

/** Cancels one of the household's invitations: its owner's, or its sender's. */
export const DELETE = withUser<IdContext>(
  async (req: NextRequest, { params }, user) => {
    const elsewhere = fromElsewhere(req)
    if (elsewhere) return elsewhere

    const { id: rawId } = await params
    const id = parseId(rawId)
    if (!id) return invitationGone()

    const failure = await householdService.cancelInvite(user.id, id)
    return failure ? refused(failure) : done()
  },
)
