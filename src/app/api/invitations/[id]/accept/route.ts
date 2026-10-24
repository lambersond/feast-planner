import { type NextRequest, NextResponse } from 'next/server'
import { fromElsewhere, refused } from '@/app/api/household/household-response'
import { errorResponse, withUser } from '@/lib/auth-handlers'
import { householdService } from '@/server/household'
import { parseId } from '@/utils/parse-id'

type Context = { params: Promise<{ id: string }> }

/** Joins the household an invitation to the person is from. */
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

    const result = await householdService.acceptInvitation(user.id, id)
    if ('error' in result) return refused(result)
    return NextResponse.json(result)
  },
)
