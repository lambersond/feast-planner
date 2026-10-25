import { type NextRequest, NextResponse } from 'next/server'
import { requestedPlan, scopeIn } from '@/app/api/meal-plan/requested-plan'
import { SHOPPING_ITEM_LIMITS as LIMITS } from '@/constants'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { addItemsSchema } from '@/schemas/shopping-list-schema'
import { shoppingListService } from '@/server/shopping-list'

/**
 * Adds things to the plan's list, as the user named them, for the shop from
 * the day `from` on: today for the browser, since only it knows the time
 * zone.
 */
export const POST = withUser(async (req: NextRequest, _context, user) => {
  const body = await readJson(req)
  const parsed = addItemsSchema.safeParse(body)
  if (!parsed.success) {
    return errorResponse(
      'INVALID_ITEMS',
      `Write what to add, up to ${LIMITS.length} characters each.`,
      400,
    )
  }
  const scope = await requestedPlan(user.id, scopeIn(body))
  if (scope instanceof Response) return scope

  const { from, names } = parsed.data
  const result = await shoppingListService.addItems(scope, from, names)
  if ('error' in result) return NextResponse.json(result, { status: 422 })

  return NextResponse.json({ list: result, scope: scope.name }, { status: 201 })
})
