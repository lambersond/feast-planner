import { type NextRequest, NextResponse } from 'next/server'
import { fromElsewhere } from '@/app/api/responses'
import { PANTRY_LIMITS as LIMITS } from '@/constants'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { addPantryItemsSchema } from '@/schemas/pantry-schema'
import { planScopeFor } from '@/server/household/plan-scope'
import { pantryService } from '@/server/pantry'

/**
 * Adds things to the person's pantry, as they named them, seen on the day
 * `seenOn`: today for the browser, since only it knows the time zone.
 */
export const POST = withUser(async (req: NextRequest, _context, user) => {
  const elsewhere = fromElsewhere(req)
  if (elsewhere) return elsewhere

  const parsed = addPantryItemsSchema.safeParse(await readJson(req))
  if (!parsed.success) {
    return errorResponse(
      'INVALID_ITEMS',
      `Write what to add, up to ${LIMITS.length} characters each.`,
      400,
    )
  }

  const { names, seenOn } = parsed.data
  const scope = await planScopeFor(user.id)
  const result = await pantryService.addItems(scope, names, seenOn)
  if ('error' in result) return NextResponse.json(result, { status: 422 })
  return NextResponse.json(result, { status: 201 })
})
