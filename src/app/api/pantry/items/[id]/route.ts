import { type NextRequest } from 'next/server'
import { done, fromElsewhere } from '@/app/api/responses'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { pantryItemSchema } from '@/schemas/pantry-schema'
import { planScopeFor } from '@/server/household/plan-scope'
import { pantryService } from '@/server/pantry'
import { parseId } from '@/utils/parse-id'
import type { IdContext } from '@/app/api/types'

const NOT_FOUND = 'That isn’t in your pantry anymore.'

/**
 * Marks something in the person's pantry always here, as salt is, so meals
 * that use it never flag it, or not.
 */
export const PATCH = withUser<IdContext>(
  async (req: NextRequest, { params }, user) => {
    const elsewhere = fromElsewhere(req)
    if (elsewhere) return elsewhere

    const { id: rawId } = await params
    const id = parseId(rawId)
    if (!id) return errorResponse('NOT_FOUND', NOT_FOUND, 404)

    const parsed = pantryItemSchema.safeParse(await readJson(req))
    if (!parsed.success) {
      return errorResponse('INVALID_ITEM', 'Say whether it’s always here.', 400)
    }

    const scope = await planScopeFor(user.id)
    if (!(await pantryService.setAlways(scope, id, parsed.data.always))) {
      return errorResponse('NOT_FOUND', NOT_FOUND, 404)
    }
    return done()
  },
)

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
