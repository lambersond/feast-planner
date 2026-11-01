import { type NextRequest, NextResponse } from 'next/server'
import { invitationGone, refused } from '@/app/api/household-response'
import { fromElsewhere } from '@/app/api/responses'
import { withUser } from '@/lib/auth-handlers'
import { householdService } from '@/server/household'
import { parseId } from '@/utils/parse-id'
import type { IdContext } from '@/app/api/types'

/** Joins the household an invitation to the person is from. */
export const POST = withUser<IdContext>(
  async (req: NextRequest, { params }, user) => {
    const elsewhere = fromElsewhere(req)
    if (elsewhere) return elsewhere

    const { id: rawId } = await params
    const id = parseId(rawId)
    if (!id) return invitationGone()

    const result = await householdService.acceptInvitation(user.id, id)
    if ('error' in result) return refused(result)
    return NextResponse.json(result)
  },
)
