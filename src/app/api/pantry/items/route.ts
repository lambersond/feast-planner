import { type NextRequest, NextResponse } from 'next/server'
import { done, fromElsewhere, wrongDay } from '@/app/api/responses'
import { PANTRY_LIMITS as LIMITS } from '@/constants'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { addPantryItemsSchema, stillHaveSchema } from '@/schemas/pantry-schema'
import { planScopeFor } from '@/server/household/plan-scope'
import { pantryService } from '@/server/pantry'

/**
 * Adds things to the person's pantry, as they named them, seen on the day
 * `seenOn`: today for the browser, since only it knows the time zone. On
 * Undo, `always`, `storedOn` and `expiresOn` put back what it takes back
 * as it was.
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

  const { names, seenOn, ...putBack } = parsed.data
  // Undo can put back a day Still have kept as tomorrow, and a day stored
  // on as late, as an add stores what's new on the day it's seen
  const wrong =
    wrongDay(seenOn, 1) ??
    (putBack.storedOn ? wrongDay(putBack.storedOn, 1) : undefined)
  if (wrong) return wrong

  const scope = await planScopeFor(user.id)
  const result = await pantryService.addItems(scope, names, seenOn, putBack)
  if ('error' in result) return NextResponse.json(result, { status: 422 })
  return NextResponse.json(result, { status: 201 })
})

/**
 * Marks things in the person's pantry as they said `today`, the browser's
 * day, that they still have them, so the meals that flagged them no longer
 * do, while a meal planned for today and not marked cooked still flags
 * them tomorrow, unless a meal cooked today used them. Not found when none
 * of them are in it. One already kept as seen later is in it, and keeps
 * that day.
 */
export const PATCH = withUser(async (req: NextRequest, _context, user) => {
  const elsewhere = fromElsewhere(req)
  if (elsewhere) return elsewhere

  const parsed = stillHaveSchema.safeParse(await readJson(req))
  if (!parsed.success) {
    return errorResponse(
      'INVALID_ITEMS',
      'Say which things you still have, and give today’s date as YYYY-MM-DD.',
      400,
    )
  }

  const { ids, today } = parsed.data
  const wrong = wrongDay(today)
  if (wrong) return wrong

  const scope = await planScopeFor(user.id)
  if ((await pantryService.stillHave(scope, ids, today)) === 0) {
    return errorResponse(
      'NOT_FOUND',
      'Those aren’t in your pantry anymore.',
      404,
    )
  }
  return done()
})
