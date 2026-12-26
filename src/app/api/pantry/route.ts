import { type NextRequest, NextResponse } from 'next/server'
import { errorResponse, withUser } from '@/lib/auth-handlers'
import { dateKeySchema } from '@/schemas/meal-plan-schema'
import { planScopeFor } from '@/server/household/plan-scope'
import { pantryService } from '@/server/pantry'

/**
 * The pantry the person uses: their household's when they're in one, as a
 * kitchen has one pantry, so there's none to choose. Pages send the
 * browser's day, as only it knows the person's time zone. Nothing here
 * reads it yet, but telling what meals have used since each thing was seen
 * will, so every page sends it from the start.
 */
export const GET = withUser(async (req: NextRequest, _context, user) => {
  const today = dateKeySchema.safeParse(req.nextUrl.searchParams.get('today'))
  if (!today.success) {
    return errorResponse(
      'INVALID_DATE',
      'Give today’s date as YYYY-MM-DD.',
      400,
    )
  }

  const scope = await planScopeFor(user.id)
  return NextResponse.json(await pantryService.getPantry(scope))
})
