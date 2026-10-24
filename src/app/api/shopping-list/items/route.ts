import { type NextRequest, NextResponse } from 'next/server'
import { SHOPPING_ITEM_LIMITS as LIMITS } from '@/constants'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { addItemsSchema } from '@/schemas/shopping-list-schema'
import { shoppingListService } from '@/server/shopping-list'

/**
 * Adds things to the list, as the user named them, for the shop from the
 * day `from` on: today for the browser, since only it knows the time zone.
 */
export const POST = withUser(async (req: NextRequest, _context, user) => {
  const parsed = addItemsSchema.safeParse(await readJson(req))
  if (!parsed.success) {
    return errorResponse(
      'INVALID_ITEMS',
      `Write what to add, up to ${LIMITS.length} characters each.`,
      400,
    )
  }

  const { from, names } = parsed.data
  const result = await shoppingListService.addItems(user.id, from, names)
  if ('error' in result) return NextResponse.json(result, { status: 422 })

  return NextResponse.json({ list: result }, { status: 201 })
})
