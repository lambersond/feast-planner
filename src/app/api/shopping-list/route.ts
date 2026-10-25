import { type NextRequest, NextResponse } from 'next/server'
import { requestedPlan, scopeIn } from '@/app/api/meal-plan/requested-plan'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { dateKeySchema } from '@/schemas/meal-plan-schema'
import { makeShoppingListSchema } from '@/schemas/shopping-list-schema'
import { shoppingListService } from '@/server/shopping-list'

const INVALID_DATE = 'Give the first day to shop for as YYYY-MM-DD.'

// The browser says which day it is, since only it knows the user's time zone
export const GET = withUser(async (req: NextRequest, _context, user) => {
  const params = req.nextUrl.searchParams
  const from = dateKeySchema.safeParse(params.get('from'))
  if (!from.success) return errorResponse('INVALID_DATE', INVALID_DATE, 400)
  const scope = await requestedPlan(user.id, params.get('scope'))
  if (scope instanceof Response) return scope

  const state = await shoppingListService.getShoppingList(scope, from.data)
  return NextResponse.json({ ...state, scope: scope.name })
})

/** Makes the plan's list from the plan, in place of its last one. */
export const POST = withUser(async (req: NextRequest, _context, user) => {
  const body = await readJson(req)
  const parsed = makeShoppingListSchema.safeParse(body)
  if (!parsed.success) return errorResponse('INVALID_DATE', INVALID_DATE, 400)
  const scope = await requestedPlan(user.id, scopeIn(body))
  if (scope instanceof Response) return scope

  const list = await shoppingListService.makeShoppingList(
    scope,
    parsed.data.from,
  )
  if (!list) {
    return errorResponse(
      'NOTHING_PLANNED',
      'No meals are planned from today, so there’s nothing to shop for yet.',
      422,
    )
  }

  return NextResponse.json({ list, scope: scope.name }, { status: 201 })
})
