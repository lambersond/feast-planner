import { type NextRequest, NextResponse } from 'next/server'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { dateKeySchema } from '@/schemas/meal-plan-schema'
import { makeShoppingListSchema } from '@/schemas/shopping-list-schema'
import { shoppingListService } from '@/server/shopping-list'

const INVALID_DATE = 'Give the first day to shop for as YYYY-MM-DD.'

// The browser says which day it is, since only it knows the user's time zone
export const GET = withUser(async (req: NextRequest, _context, user) => {
  const from = dateKeySchema.safeParse(req.nextUrl.searchParams.get('from'))
  if (!from.success) return errorResponse('INVALID_DATE', INVALID_DATE, 400)

  return NextResponse.json(
    await shoppingListService.getShoppingList(user.id, from.data),
  )
})

/** Makes the list from the plan, in place of the last one. */
export const POST = withUser(async (req: NextRequest, _context, user) => {
  const parsed = makeShoppingListSchema.safeParse(await readJson(req))
  if (!parsed.success) return errorResponse('INVALID_DATE', INVALID_DATE, 400)

  const list = await shoppingListService.makeShoppingList(
    user.id,
    parsed.data.from,
  )
  if (!list) {
    return errorResponse(
      'NOTHING_PLANNED',
      'No meals are planned from today, so there’s nothing to shop for yet.',
      422,
    )
  }

  return NextResponse.json({ list }, { status: 201 })
})
