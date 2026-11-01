import { type NextRequest, NextResponse } from 'next/server'
import { requestedPlan } from '@/app/api/requested-plan'
import { errorResponse, withUser } from '@/lib/auth-handlers'
import { dateKeySchema } from '@/schemas/meal-plan-schema'
import { mealPlanService } from '@/server/meal-plan'

/**
 * The plan's meals cooked from the day `since` to `until`, the latest
 * first, and whether any were cooked before.
 */
export const GET = withUser(async (req: NextRequest, _context, user) => {
  const params = req.nextUrl.searchParams
  const since = dateKeySchema.safeParse(params.get('since'))
  const until = dateKeySchema.safeParse(params.get('until'))
  if (!since.success || !until.success || until.data < since.data) {
    return errorResponse(
      'INVALID_DATE',
      'Give the first and last days to list as YYYY-MM-DD, in that order.',
      400,
    )
  }
  const scope = await requestedPlan(user.id, params.get('scope'))
  if (scope instanceof Response) return scope

  const cooked = await mealPlanService.cookedMeals(
    scope,
    since.data,
    until.data,
  )
  return NextResponse.json({ ...cooked, scope: scope.name })
})
