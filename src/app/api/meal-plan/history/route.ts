import { type NextRequest, NextResponse } from 'next/server'
import { requestedPlan } from '@/app/api/requested-plan'
import { errorResponse, withUser } from '@/lib/auth-handlers'
import { dateKeySchema } from '@/schemas/meal-plan-schema'
import { mealPlanService } from '@/server/meal-plan'

/**
 * The recipes had on the plan in the weeks up to today, so picking can
 * favor ones not had lately. The browser says which day it is, since only
 * it knows the user's time zone.
 */
export const GET = withUser(async (req: NextRequest, _context, user) => {
  const params = req.nextUrl.searchParams
  const today = dateKeySchema.safeParse(params.get('today'))
  if (!today.success) {
    return errorResponse(
      'INVALID_DATE',
      'Give the day to look back from as YYYY-MM-DD.',
      400,
    )
  }
  const scope = await requestedPlan(user.id, params.get('scope'))
  if (scope instanceof Response) return scope

  const recipes = await mealPlanService.recentMeals(scope, today.data)
  return NextResponse.json({ recipes, scope: scope.name })
})
