import { type NextRequest } from 'next/server'
import { done, fromElsewhere, wrongDay } from '@/app/api/responses'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { pantryItemSchema } from '@/schemas/pantry-schema'
import { planScopeFor } from '@/server/household/plan-scope'
import { pantryService } from '@/server/pantry'
import { parseId } from '@/utils/parse-id'
import type { IdContext } from '@/app/api/types'

const NOT_FOUND = 'That isn’t in your pantry anymore.'

/**
 * Marks something in the person's pantry always here, as salt is, so meals
 * that use it never flag it, or not. Or sets its dates: the day it was
 * stored, no later than the browser's today, and the day it expires, or
 * none without `expiresOn`.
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
      return errorResponse(
        'INVALID_ITEM',
        'Say whether it’s always here, or give its dates as YYYY-MM-DD.',
        400,
      )
    }

    const change = parsed.data
    const wrong = 'always' in change ? undefined : wrongDay(change.storedOn)
    if (wrong) return wrong

    const scope = await planScopeFor(user.id)
    const found =
      'always' in change
        ? await pantryService.setAlways(scope, id, change.always)
        : await pantryService.setDates(scope, id, change)
    if (!found) return errorResponse('NOT_FOUND', NOT_FOUND, 404)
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
