import { type NextRequest, NextResponse } from 'next/server'
import { requestedPlan, scopeIn } from '@/app/api/meal-plan/requested-plan'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { checkItemSchema } from '@/schemas/shopping-list-schema'
import { shoppingListService } from '@/server/shopping-list'
import { parseId } from '@/utils/parse-id'

type Context = { params: Promise<{ id: string }> }

const NOT_FOUND =
  'That isn’t on your shopping list anymore. Refresh the page to see the list.'

/**
 * Checks an item off the plan's list, or back on, in the shop from the day
 * `from` on: today for the browser, since only it knows the time zone.
 */
export const PATCH = withUser<Context>(
  async (req: NextRequest, { params }, user) => {
    const { id: rawId } = await params
    const id = parseId(rawId)
    if (!id) return errorResponse('NOT_FOUND', NOT_FOUND, 404)

    const body = await readJson(req)
    const parsed = checkItemSchema.safeParse(body)
    if (!parsed.success) {
      return errorResponse('INVALID_ITEM', 'Say whether it’s checked off.', 400)
    }
    const scope = await requestedPlan(user.id, scopeIn(body))
    if (scope instanceof Response) return scope

    const { checked, from } = parsed.data
    const found = await shoppingListService.checkItem(scope, id, checked, from)
    if (!found) return errorResponse('NOT_FOUND', NOT_FOUND, 404)
    return new NextResponse(undefined, { status: 204 })
  },
)

/**
 * Takes something added off the plan's list. What the plan needs stays on
 * it while it's planned, so it isn't found here.
 */
export const DELETE = withUser<Context>(
  async (req: NextRequest, { params }, user) => {
    const { id: rawId } = await params
    const id = parseId(rawId)
    if (!id) return errorResponse('NOT_FOUND', NOT_FOUND, 404)
    // A request without a body asks for no plan in particular
    const scope = await requestedPlan(user.id, scopeIn(await readJson(req)))
    if (scope instanceof Response) return scope

    if (!(await shoppingListService.removeItem(scope, id))) {
      return errorResponse('NOT_FOUND', NOT_FOUND, 404)
    }
    return new NextResponse(undefined, { status: 204 })
  },
)
