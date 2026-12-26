import { type NextRequest } from 'next/server'
import { done, fromElsewhere } from '@/app/api/responses'
import { errorResponse, withUser } from '@/lib/auth-handlers'
import { planScopeFor } from '@/server/household/plan-scope'
import { pantryService } from '@/server/pantry'
import { parseId } from '@/utils/parse-id'
import type { IdContext } from '@/app/api/types'

const NOT_FOUND = 'That isn’t in your pantry anymore.'

/** Takes something out of the person's pantry. */
export const DELETE = withUser<IdContext>(
  async (req: NextRequest, { params }, user) => {
    const elsewhere = fromElsewhere(req)
    if (elsewhere) return elsewhere

    const { id: rawId } = await params
    const id = parseId(rawId)
    if (!id) return errorResponse('NOT_FOUND', NOT_FOUND, 404)

    const scope = await planScopeFor(user.id)
    if (!(await pantryService.removeItem(scope, id))) {
      return errorResponse('NOT_FOUND', NOT_FOUND, 404)
    }
    return done()
  },
)
